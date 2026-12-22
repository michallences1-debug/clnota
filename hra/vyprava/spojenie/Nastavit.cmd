@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Najprv treba Node.js 20 alebo novsi. & pause & exit /b 1)
node setup.mjs
if errorlevel 1 (pause & exit /b 1)
start "" "%USERPROFILE%\.clnota\spojenie\Dennik.html"
pause
