@echo off
setlocal
cd /d "%~dp0.."
if exist "%~dp0..\.tools\node.exe" set "PATH=%~dp0..\.tools;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.9 or newer from https://nodejs.org first.
  pause
  exit /b 1
)
node --env-file-if-exists=.env scripts/tunnel.mjs --phone-only
if errorlevel 1 pause
endlocal
