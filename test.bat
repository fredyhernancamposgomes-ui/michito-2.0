@echo off
setlocal
set "GODOT=C:\Users\carlos\AppData\Local\Programs\Godot\Godot_v4.7.2-stable_win64_console.exe"
if not exist "%GODOT%" (
    echo No se encontro Godot en:
    echo   %GODOT%
    pause
    exit /b 1
)
"%GODOT%" --headless --path "%~dp0." -- --test
pause
