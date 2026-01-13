@echo off
chcp 65001 >nul 2>&1
title PlateGate LPR - Baslat
color 0A

echo.
echo  ========================================
echo     PlateGate LPR System
echo     Sunucu Baslatiliyor...
echo  ========================================
echo.

:: Get script directory
set "ROOT_DIR=%~dp0"
set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "VENV_DIR=%BACKEND_DIR%\venv"

echo  Calisma dizini: %ROOT_DIR%
echo  Backend dizini: %BACKEND_DIR%
echo  Venv dizini: %VENV_DIR%
echo.

:: Check if venv exists
if not exist "%VENV_DIR%\Scripts\activate.bat" (
    echo  [HATA] Sanal ortam bulunamadi!
    echo.
    echo  Beklenen konum: %VENV_DIR%
    echo.
    echo  Lutfen once install.bat calistirin.
    echo.
    pause
    exit /b 1
)

:: Check if server.py exists
if not exist "%BACKEND_DIR%\server.py" (
    echo  [HATA] server.py bulunamadi!
    echo  Beklenen konum: %BACKEND_DIR%\server.py
    pause
    exit /b 1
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

:: Check if node_modules exists
if not exist "%FRONTEND_DIR%\node_modules" (
    echo  [UYARI] node_modules bulunamadi, kuruluyor...
    where yarn >nul 2>&1
    if %errorLevel% equ 0 (
        call yarn install
    ) else (
        call npm install --legacy-peer-deps
    )
    if %errorLevel% neq 0 (
        echo  [HATA] Bagimliliklari kurulamadi!
        pause
        exit /b 1
    )
)

echo  Frontend baslatiliyor...
where yarn >nul 2>&1
if %errorLevel% equ 0 (
    start "PlateGate Frontend" cmd /k "set BROWSER=none && yarn start"
) else (
    start "PlateGate Frontend" cmd /k "set BROWSER=none && npm start"
)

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
timeout /t 10 /nobreak >nul
start http://localhost:3000

echo.
echo  Bu pencereyi kapatabilirsiniz.
echo  Sunuculari durdurmak icin: stop.bat
echo.
pause
exit /b 0
