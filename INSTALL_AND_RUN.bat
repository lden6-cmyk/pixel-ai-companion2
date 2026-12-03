@echo off
setlocal
title Pixel AI Companion - Install and Run
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install the LTS version from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -v') do set NODEV=%%v
for /f "delims=" %%v in ('call npm -v') do set NPMV=%%v
echo Node %NODEV%  npm %NPMV%
if not exist "node_modules\electron\dist\electron.exe" (
  echo Installing dependencies, please wait...
  call npm install --no-audit --no-fund > install.log 2>&1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] electron.exe is missing after install. See install.log, then run REPAIR_AND_RUN.bat
  pause
  exit /b 1
)
"node_modules\electron\dist\electron.exe" --version >nul 2>&1
if errorlevel 1 (
  echo [ERROR] electron.exe exists but cannot start. Run REPAIR_AND_RUN.bat
  pause
  exit /b 1
)
echo Starting Pixel AI Companion...
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
