import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');
const frontendDistIndex = path.join(frontendDir, 'dist', 'index.html');

const args = new Set(process.argv.slice(2));
const forceRebuild =
  args.has('--rebuild') ||
  process.env.npm_config_rebuild === 'true';
const buildOnly = args.has('--build-only');
const showDebugLogs = args.has('--debug') || process.env.POKER_DEBUG_LOGS === '1';
const isWin = process.platform === 'win32';
const HOLE_CARD_SPOILER_RE = /\bcards:\s+(?:10|[2-9JQKA])[♠♥♦♣]\s+(?:10|[2-9JQKA])[♠♥♦♣]/;

function runNpm(npmArgs, cwd) {
  const npmExecPath = process.env.npm_execpath;
  let result;

  // Prefer spawning npm's JS entrypoint directly via process.execPath (zero shell: true / zero DEP0190 on Windows Node 22)
  if (npmExecPath && fs.existsSync(npmExecPath)) {
    result = spawnSync(process.execPath, [npmExecPath, ...npmArgs], {
      cwd,
      stdio: 'inherit',
      env: process.env,
    });
  } else if (isWin) {
    result = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm', ...npmArgs], {
      cwd,
      stdio: 'inherit',
      env: process.env,
    });
  } else {
    result = spawnSync('npm', npmArgs, {
      cwd,
      stdio: 'inherit',
      env: process.env,
    });
  }

  if (result.error) {
    console.error(`[LAN] 执行 npm ${npmArgs.join(' ')} 失败:`, result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`[LAN] 命令 npm ${npmArgs.join(' ')} 退出码异常: ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

function hasDependenciesInstalled() {
  const rootModules = path.join(rootDir, 'node_modules');
  const backendModules = path.join(backendDir, 'node_modules');
  const frontendModules = path.join(frontendDir, 'node_modules');
  const hasBackendDeps =
    fs.existsSync(path.join(rootModules, 'express')) ||
    fs.existsSync(path.join(backendModules, 'express'));
  const hasFrontendDeps =
    fs.existsSync(path.join(rootModules, 'vite')) ||
    fs.existsSync(path.join(frontendModules, 'vite'));
  return hasBackendDeps && hasFrontendDeps;
}

function ensureFrontendBuild() {
  if (!hasDependenciesInstalled()) {
    console.log('[LAN] 检测到依赖尚未安装，正在自动执行 npm install ...');
    runNpm(['install'], rootDir);
  }

  const needsBuild = forceRebuild || buildOnly || !fs.existsSync(frontendDistIndex);
  if (!needsBuild) {
    console.log('[LAN] 已检测到前端生产构建产物 (frontend/dist)，跳过构建（执行 npm run lan:rebuild 或 npm run lan -- --rebuild 可强制重新构建）。');
    return;
  }

  console.log('[LAN] 正在构建前端静态资源...');
  runNpm(['run', 'build'], frontendDir);

  if (!fs.existsSync(frontendDistIndex)) {
    console.error('[LAN] 前端构建完成但未找到 frontend/dist/index.html，启动中止。');
    process.exit(1);
  }
  console.log('[LAN] 前端生产构建完成。');
}

function startServer() {
  const port = process.env.PORT || '3000';
  const serverEntry = path.join(backendDir, 'server.js');
  const childEnv = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    SERVE_FRONTEND: '1',
  };

  console.log(`[LAN] 正在启动德州扑克局域网单端口服务（端口 ${port}）...`);
  const child = spawn(process.execPath, [serverEntry], {
    cwd: backendDir,
    stdio: showDebugLogs ? 'inherit' : ['inherit', 'pipe', 'inherit'],
    env: childEnv,
  });

  if (!showDebugLogs && child.stdout) {
    let buffer = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!HOLE_CARD_SPOILER_RE.test(line)) {
          process.stdout.write(`${line}\n`);
        }
      }
    });
    child.stdout.on('end', () => {
      if (buffer && !HOLE_CARD_SPOILER_RE.test(buffer)) {
        process.stdout.write(buffer);
      }
      buffer = '';
    });
  }

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };

  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  child.on('exit', (code, signal) => {
    if (signal) {
      process.exit(0);
    }
    process.exit(code ?? 0);
  });

  child.on('error', (err) => {
    console.error('[LAN] 启动后端服务失败:', err.message);
    process.exit(1);
  });
}

ensureFrontendBuild();
if (!buildOnly) {
  startServer();
}
