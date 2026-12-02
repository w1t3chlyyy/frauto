@echo off
chcp 65001 >nul
rem Добавляет Autopost (сайт + воркер) в автозапуск Windows: стартует при входе в систему.
set "T=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\autopost.bat"
> "%T%" echo @echo off
>> "%T%" echo cd /d "%~dp0"
>> "%T%" echo start "Autopost" /min cmd /c "npm start"
echo Готово. Autopost будет запускаться при каждом входе в Windows.
echo Чтобы отключить, удалите файл: %T%
pause
