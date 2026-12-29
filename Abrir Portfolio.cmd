@echo off
title Portfolio
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta o Node.js 24 ou mais recente: https://nodejs.org & pause & exit /b)
node servidor/servidor.mjs --abrir
pause
