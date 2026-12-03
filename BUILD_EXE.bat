@echo off
setlocal
title Pixel AI Companion - Build EXE
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install LTS from https://nodejs.org
  pause
  exit /b 1
)
call npm install --no-audit --no-fund > install.log 2>&1
if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] electron.exe missing. See install.log and run REPAIR_AND_RUN.bat
  pause
  exit /b 1
)
call npm run dist
if errorlevel 1 (
  echo [ERROR] Build failed. Read the messages above.
  pause
  exit /b 1
)
dir dist\*.exe
echo Done. Installer and portable files are in the dist folder.
pause
