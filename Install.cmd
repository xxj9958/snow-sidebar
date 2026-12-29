@echo off
cd /d "%~dp0"
node install.cjs
if errorlevel 1 pause
