@echo off
setlocal
chcp 65001 >nul 2>&1
title PlateGate LPR - Baslat
color 0A

echo.
echo  ========================================
echo     PlateGate LPR System
echo     Sunucu Baslatiliyor...
echo  ========================================
echo.

set "INSTALL_DIR=%~dp0"
set "BACKEND_DIR=%INSTALL_DIR%backend"
set "FRONTEND_DIR=%INSTALL_DIR%frontend"
set "VENV_DIR=%BACKEND_DIR%\venv"

:: Check if venv exists
if not exist "%VENV_DIR%\Scripts\activate.bat" (
    echo  [HATA] Sanal ortam bulunamadi!
    echo  Lutfen once install.bat calistirin.
    pause
    goto :end
)

:: Start Backend
echo  [1/2] Backend baslatiliyor...
cd /d "%BACKEND_DIR%"
start "PlateGate Backend" cmd /k "call "%VENV_DIR%\Scripts\activate.bat" && python -m uvicorn server:app --host 0.0.0.0 --port 8001 --reload"

:: Wait for backend to start
echo  Backend baslamasi bekleniyor...
timeout /t 5 /nobreak >nul

:: Start Frontend
echo  [2/2] Frontend baslatiliyor...
cd /d "%FRONTEND_DIR%"
start "PlateGate Frontend" cmd /k "set BROWSER=none && npm start"

echo.
echo  ========================================
echo     SUNUCULAR BASLATILDI!
echo  ========================================
echo.
echo  Backend: http://localhost:8001
echo  Frontend: http://localhost:3000
echo  LCD Display: http://localhost:3000/lcd
echo.
echo  Tarayici aciliyor...
timeout /t 8 /nobreak >nul
start http://localhost:3000

echo.
echo  Bu pencereyi kapatabilirsiniz.
echo  Sunuculari durdurmak icin: stop.bat
echo.

:end
endlocal
pause
