@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
node agents.mjs inbox
if errorlevel 1 (pause & exit /b 1)
start "" "%USERPROFILE%\.clnota\spojenie\Dennik.html"
