@echo off
setlocal
cd /d "%~dp0.."
if exist "%~dp0..\.tools\node.exe" set "PATH=%~dp0..\.tools;%PATH%"
node --env-file-if-exists=.env scripts/restore-event.mjs --now
if errorlevel 1 pause
endlocal
