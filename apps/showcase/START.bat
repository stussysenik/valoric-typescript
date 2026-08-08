@echo off
rem START.bat — double-click on Windows. Serves the stick on :4173 and opens the browser.
cd /d %~dp0
start http://localhost:4173/
python -m http.server 4173
