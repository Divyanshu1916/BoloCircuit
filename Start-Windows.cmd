@echo off
title BoloCircuit
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org and reopen this file.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:3000 in your browser. Keep this window open.
echo To enable the voice coach, follow the .env instructions in README.md.
node server.mjs
pause
