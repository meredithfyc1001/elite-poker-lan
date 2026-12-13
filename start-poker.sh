#!/usr/bin/env bash
set -euo pipefail

echo "======================================================"
echo "  精英德州扑克 · 局域网 6 人桌一键启动"
echo "======================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 18+ 后重试。"
  exit 1
fi

if [ ! -d "backend/node_modules" ]; then
  echo "[1/2] 正在安装后端依赖..."
  npm --prefix backend install
fi

if [ ! -d "frontend/node_modules" ]; then
  echo "[2/2] 正在安装前端依赖..."
  npm --prefix frontend install
fi

echo "正在通过 npm run lan 启动单端口局域网服务..."
exec npm run lan -- "$@"