@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 期效管家 1.9.21
set "NODE_BIN="
where node >nul 2>&1 && set "NODE_BIN=node"
if "%NODE_BIN%"=="" if exist "C:\Program Files\nodejs\node.exe" set "NODE_BIN=C:\Program Files\nodejs\node.exe"
if "%NODE_BIN%"=="" if exist "C:\Program Files (x86)\nodejs\node.exe" set "NODE_BIN=C:\Program Files (x86)\nodejs\node.exe"
if "%NODE_BIN%"=="" if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_BIN=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if "%NODE_BIN%"=="" (
  echo 找不到 Node.js，請先安裝 Node.js 再啟動。
  pause
  exit /b 1
)
"%NODE_BIN%" scripts\serve.mjs
pause
