@echo off
setlocal
cd /d "%~dp0"
node --env-file-if-exists=.env scripts/tunnel.mjs
if errorlevel 1 pause
endlocal
