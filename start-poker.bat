@echo off
chcp 65001 >nul
title Elite Poker LAN Server
echo ======================================================
echo   精英德州扑克 · 局域网 6 人桌一键启动
echo ======================================================

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js 18+ 后重试。
    pause
    exit /b 1
)

if not exist "backend\node_modules" (
    echo [1/2] 正在安装后端依赖...
    call npm --prefix backend install
    if %errorlevel% neq 0 (
        echo [错误] 后端依赖安装失败。
        pause
        exit /b 1
    )
)

if not exist "frontend\node_modules" (
    echo [2/2] 正在安装前端依赖...
    call npm --prefix frontend install
    if %errorlevel% neq 0 (
        echo [错误] 前端依赖安装失败。
        pause
        exit /b 1
    )
)

echo 正在通过 npm run lan 启动单端口局域网服务...
call npm run lan %*
pause