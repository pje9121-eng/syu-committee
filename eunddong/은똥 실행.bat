@echo off
chcp 65001 >nul
title 은똥 업무 비서
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 가 필요합니다. https://nodejs.org 에서 LTS 버전을 설치하세요. & pause & exit /b 1)
node server.js --open
pause
