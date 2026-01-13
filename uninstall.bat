@echo off
chcp 65001 >nul 2>&1
title PlateGate LPR - Kaldir
color 0E

echo.
echo  ========================================
echo     PlateGate LPR System
echo     Kaldirma Islemi
echo  ========================================
echo.

:: Get script directory
set "ROOT_DIR=%~dp0"
set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"

echo  UYARI: Bu islem sunuculari durduracak ve
echo  sanal ortami silecektir.
echo.
echo  Veritabani (plategate.db) SILINMEYECEKTIR.
echo.
set /p CONFIRM="Devam etmek istiyor musunuz? (E/H): "

if /i not "%CONFIRM%"=="E" (
    echo  Islem iptal edildi.
    pause
    exit /b 0
)

echo.
echo  [1/3] Sunucular durduruluyor...
call "%ROOT_DIR%\stop.bat" >nul 2>&1

echo  [2/3] Sanal ortam siliniyor...
if exist "%BACKEND_DIR%\venv" (
    rmdir /s /q "%BACKEND_DIR%\venv"
    echo  [OK] Sanal ortam silindi
) else (
    echo  [BILGI] Sanal ortam zaten yok
)

echo  [3/3] Node modulleri siliniyor...
if exist "%FRONTEND_DIR%\node_modules" (
    rmdir /s /q "%FRONTEND_DIR%\node_modules"
    echo  [OK] Node modulleri silindi
) else (
    echo  [BILGI] Node modulleri zaten yok
)

echo.
echo  ========================================
echo     KALDIRMA TAMAMLANDI!
echo  ========================================
echo.
echo  Veritabani korundu: %BACKEND_DIR%\plategate.db
echo  Yeniden kurmak icin: install.bat
echo.
pause
exit /b 0
