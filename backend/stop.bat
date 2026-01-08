@echo off
chcp 65001 >nul
title PlateGate LPR - Stop Services
color 0C

echo ========================================
echo    Stopping PlateGate Services
echo ========================================
echo.

:: Kill Python processes (backend)
echo Stopping Backend...
taskkill /F /IM python.exe /FI "WINDOWTITLE eq PlateGate Backend*" >nul 2>&1
taskkill /F /IM uvicorn.exe >nul 2>&1

:: Kill Node processes (frontend)
echo Stopping Frontend...
taskkill /F /IM node.exe /FI "WINDOWTITLE eq PlateGate Frontend*" >nul 2>&1

:: Kill any remaining
taskkill /F /FI "WINDOWTITLE eq PlateGate*" >nul 2>&1

echo.
echo [OK] All PlateGate services stopped.
echo.
timeout /t 3 /nobreak >nul
