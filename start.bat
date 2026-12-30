@echo off
cd /d "%~dp0"
echo Starting AI Girls: Compute Crisis (http://127.0.0.1:5173) ...
start "" http://127.0.0.1:5173
node server.mjs
pause
