@echo off
rem Добавляет воркер в автозапуск Windows: он будет стартовать при входе в систему.
set "T=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\autopost-worker.bat"
> "%T%" echo @echo off
>> "%T%" echo cd /d "%~dp0"
>> "%T%" echo start "Autopost worker" /min cmd /c "npm run worker"
echo Готово. Воркер будет запускаться при каждом входе в Windows.
echo Чтобы отключить, удалите файл: %T%
pause
