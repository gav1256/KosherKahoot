@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Party Quiz - server preview (this computer only)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org then run this again.
  pause
  exit /b 1
)
if not exist node_modules\ws (
  echo First start: installing one small package...
  call npm install --omit=dev --no-audit --no-fund
)
echo Starting the server version (the same one the Oracle VM runs) on this computer only.
echo Nothing is deployed. Data is saved in the host-data folder next to this file.
echo Close this window to stop.
start "" cmd /c "timeout /t 3 >nul & start http://localhost:8787/"
node --disable-warning=ExperimentalWarning --env-file-if-exists=.env.server host/server.mjs
pause
