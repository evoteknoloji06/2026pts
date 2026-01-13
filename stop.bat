@echo off
chcp 65001 >nul 2>&1
title PlateGate LPR - Durdur
color 0C

echo.
echo  ========================================
echo     PlateGate LPR System
echo     Sunucular Durduruluyor...
echo  ========================================
echo.

:: Kill Python processes (Backend)
echo  [1/2] Backend durduruluyor...
taskkill /F /FI "WINDOWTITLE eq PlateGate Backend*" >nul 2>&1
taskkill /F /IM python.exe >nul 2>&1

:: Kill Node processes (Frontend)
echo  [2/2] Frontend durduruluyor...
taskkill /F /FI "WINDOWTITLE eq PlateGate Frontend*" >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1

:: Kill any remaining processes on ports
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8001" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo  ========================================
echo     SUNUCULAR DURDURULDU!
echo  ========================================
echo.
echo  Yeniden baslatmak icin: start.bat
echo.
pause
exit /b 0
