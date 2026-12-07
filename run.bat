@echo off
setlocal
set "GODOT=C:\Users\carlos\AppData\Local\Programs\Godot\Godot_v4.7.2-stable_win64.exe"
if not exist "%GODOT%" (
    echo No se encontro Godot en:
    echo   %GODOT%
    echo Edita este archivo con la ruta correcta.
    pause
    exit /b 1
)
start "" "%GODOT%" --path "%~dp0."
