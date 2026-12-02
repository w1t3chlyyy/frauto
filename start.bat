@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Autopost: запускаю сайт и воркер. Не закрывайте это окно.
call npm start
pause
