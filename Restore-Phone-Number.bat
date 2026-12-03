@echo off
setlocal
cd /d "%~dp0"
node --env-file-if-exists=.env scripts/restore-event.mjs --now
if errorlevel 1 pause
endlocal
