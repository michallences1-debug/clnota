@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Najprv treba Node.js 20 alebo novsi. & pause & exit /b 1)
if "%~1"=="" (
  node setup.mjs
) else (
  node split.mjs pair < "%~1"
)
if errorlevel 1 (pause & exit /b 1)
start "" "%USERPROFILE%\.clnota\spojenie\Dennik.html"
pause
