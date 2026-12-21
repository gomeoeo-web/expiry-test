@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_BIN="
where node >nul 2>&1 && set "NODE_BIN=node"
if "%NODE_BIN%"=="" if exist "C:\Program Files\nodejs\node.exe" set "NODE_BIN=C:\Program Files\nodejs\node.exe"
if "%NODE_BIN%"=="" if exist "C:\Program Files (x86)\nodejs\node.exe" set "NODE_BIN=C:\Program Files (x86)\nodejs\node.exe"
if "%NODE_BIN%"=="" (
  echo Node.js not found. Please install Node.js first.
  pause
  exit /b 1
)
"%NODE_BIN%" scripts\pack-apk.mjs
pause