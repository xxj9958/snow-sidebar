@echo off
cd /d "%~dp0"
node start.cjs --copy
if errorlevel 1 pause
