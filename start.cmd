@echo off
rem Start the vacation app with the Bun that comes with Freebuff Desktop.
rem Usage:
rem   start.cmd            - only this computer can open the app (port 3000)
rem   start.cmd network    - other computers in your network can open the app (port 18080)
set "BUN=%LOCALAPPDATA%\Programs\@codebufffreebuff-desktop\resources\bun\bun.exe"
if not exist "%BUN%" (
  echo Bun was not found at "%BUN%".
  echo Open Freebuff Desktop once, or edit this file to point to your bun.exe.
  pause
  exit /b 1
)
if /i "%~1"=="network" (
  set "VACATION_HOST=0.0.0.0"
  if not defined VACATION_PORT set "VACATION_PORT=18080"
)
"%BUN%" run "%~dp0server.js"
pause
