@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo === Installation de QCM Trainer (Windows) ===

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
  echo Erreur : Node.js est introuvable.
  echo Installez Node.js LTS depuis https://nodejs.org puis relancez install.bat.
  pause
  exit /b 1
)

echo Node.js detecte :
node -v

echo 1/3 Installation des dependances...
call npm install
if %ERRORLEVEL% NEQ 0 (
  echo Echec de npm install.
  pause
  exit /b 1
)

echo 2/3 Compilation de l'application...
call npm run build
if %ERRORLEVEL% NEQ 0 (
  echo Echec du build.
  pause
  exit /b 1
)

echo 3/3 Generation des icones et du raccourci Bureau...
node scripts\build-launchers.mjs

set "APP_DIR=%CD%"
set "VBS_PATH=%APP_DIR%\Launch QCM Trainer.vbs"
set "ICO_PATH=%APP_DIR%\src\assets\images\app-icon.ico"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); " ^
  "$lnk = $ws.CreateShortcut((Join-Path $desktop 'QCM Trainer.lnk')); " ^
  "$lnk.TargetPath = 'wscript.exe'; " ^
  "$lnk.Arguments = '\"%VBS_PATH%\"'; " ^
  "$lnk.WorkingDirectory = '%APP_DIR%'; " ^
  "$lnk.IconLocation = '%ICO_PATH%'; " ^
  "$lnk.Description = 'Lancer QCM Trainer localement'; " ^
  "$lnk.Save()"

echo.
echo Installation terminee !
echo Un raccourci "QCM Trainer" a ete cree sur votre Bureau.
pause
