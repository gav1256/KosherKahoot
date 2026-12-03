@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.9 or newer is required. Install it from https://nodejs.org
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);if(!(v[0]>22||(v[0]===22&&v[1]>=9))) process.exit(1)"
if errorlevel 1 (
  echo Please update Node.js to version 22.9 or newer.
  pause
  exit /b 1
)
echo.
echo PartyLine - phone-in party quiz
echo Open the Local URL printed below in your browser.
echo Keep this window open during your event. Press Ctrl+C to stop.
echo.
node --env-file-if-exists=.env server.mjs
if errorlevel 1 (
  echo.
  echo PartyLine stopped with an error. Check the message above.
  pause
)
endlocal
