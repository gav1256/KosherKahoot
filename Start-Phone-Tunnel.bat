@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.9 or newer from https://nodejs.org first.
  pause
  exit /b 1
)
node --env-file-if-exists=.env scripts/tunnel.mjs
if errorlevel 1 pause
endlocal
