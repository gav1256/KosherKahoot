@echo off
setlocal
cd /d "%~dp0.."
if exist "%~dp0..\.tools\node.exe" set "PATH=%~dp0..\.tools;%PATH%"
node scripts/set-paid-password.mjs
set "password_exit=%errorlevel%"
pause
exit /b %password_exit%
