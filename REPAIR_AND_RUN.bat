@echo off
setlocal
title Pixel AI Companion - Repair
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install LTS from https://nodejs.org
  pause
  exit /b 1
)
echo Removing old node_modules...
if exist node_modules rmdir /s /q node_modules
if exist package-lock.json del package-lock.json
call npm cache verify
echo Reinstalling, please wait...
call npm install --no-audit --no-fund --foreground-scripts > repair.log 2>&1
if not exist "node_modules\electron\dist\electron.exe" (
  echo Electron binary missing, trying its installer directly...
  call node node_modules\electron\install.js >> repair.log 2>&1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] Still no electron.exe. See repair.log. Check your internet, antivirus, and try again.
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
