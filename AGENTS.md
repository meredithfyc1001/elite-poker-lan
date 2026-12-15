# AGENTS.md

本项目为基于 `opadips/Elite-Poker` 改造的 6 人桌纯局域网中文德州扑克 Web 应用。

## 项目架构

- 根目录使用 `npm workspaces` 统一管理 `backend` 与 `frontend` 依赖。
- 通过 `scripts/start-lan.js` 单端口（默认 `3000`）统一托管前端构建产物 `frontend/dist`、REST API 与 WebSocket。

## Windows 本地环境铁律

1. **命令执行**：终端统一使用 `npm.cmd` 或 `node`（禁止依赖易被 PowerShell 策略拦截的 `npm.ps1`）：
   - `npm.cmd test`
   - `npm.cmd run build`
   - `npm.cmd run lan`
   - `npm.cmd run lan:rebuild`
2. **依赖安装**：仅在仓库根目录执行依赖安装，严禁在 `backend/` 或 `frontend/` 子目录生成未跟踪的 `package-lock.json`。
3. **后台服务与端口清理**：需要常驻服务供真机试玩时，使用分离进程（如 `Start-Process`）拉起，禁止前台阻塞会话；测试或验证结束后务必终止临时进程并释放 `3000`（及临时）端口。
4. **Git 代理**：访问 GitHub 超时时，仅在单次命令附加代理参数，严禁修改全局 Git 配置：
   `git -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push origin <branch>`

## 核心工程红线（严禁破坏）

1. **6 个核心扑克子引擎零触碰**：除非明确授权，严禁修改 `backend/game/` 下的：
   - `Deck.js`
   - `HandEvaluator.js`
   - `PotManager.js`
   - `BettingRound.js`
   - `HandLifecycle.js`
   - `PlayerActionValidator.js`
   前后端 WebSocket / REST 协议事件名与状态枚举 Key 必须保持英文不变。
2. **防作弊与信息脱敏**：
   - `Game.getState(viewerPlayerId)` 必须按接收者严格脱敏未亮牌底牌。
   - 局部 All-in（场上仍有 2 名及以上深码玩家可继续下注）时绝不可提前公开任何底牌。
   - `scripts/start-lan.js` 默认过滤终端底牌明文日志（仅 `--debug` 放行）。
3. **纯局域网离线 & 跨平台**：
   - 严禁引入任何外网 CDN、外网字体、外网二维码或公网 API。
   - 前端 HTTP 与 WebSocket 地址必须基于 `window.location.host` 与当前协议动态拼接。
   - 脚本须兼容 Windows / Linux / macOS，禁止使用触发 `DEP0190` 的 Node `shell: true` 弃用写法。
4. **中文化与交互规范**：
   - 保持统一、专业的中文德州扑克术语。
   - 严禁使用浏览器原生 `window.prompt` / `window.confirm` / `window.alert`，统一通过 `DialogModal.jsx` 实现。
   - 移动端重点保障 `375x667`、`390x844` 竖屏 `100dvh` 零横向溢出、零关键元素遮挡。

## 分支与交接纪律

- 新功能必须从干净的 `main` 切出独立 `feat/<name>` 分支开发，经独立只读会话验收通过后再 Fast-Forward 合入 `main`。
- 每次开发、修复或验收结束前，必须清理全部临时测试脚本与临时进程，确保 `git status` 为 `working tree clean`，仅输出高密度结构化交接回执。
