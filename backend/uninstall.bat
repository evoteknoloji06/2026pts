@echo off
chcp 65001 >nul
title PlateGate LPR - Uninstaller
color 0E

echo ========================================
echo    PlateGate LPR Uninstaller
echo ========================================
echo.
echo This will remove PlateGate and all data.
echo.

set /p confirm="Are you sure? (Y/N): "
if /i not "%confirm%"=="Y" (
    echo Cancelled.
    pause
    exit /b 0
)

set INSTALL_DIR=%~dp0
set VENV_DIR=%INSTALL_DIR%venv

echo.
echo Stopping services...
call "%INSTALL_DIR%stop.bat" >nul 2>&1

echo Removing virtual environment...
if exist "%VENV_DIR%" (
    rmdir /s /q "%VENV_DIR%"
    echo [OK] Virtual environment removed
)

echo Removing database...
if exist "%INSTALL_DIR%backend\plategate.db" (
    del /f /q "%INSTALL_DIR%backend\plategate.db"
    echo [OK] Database removed
)

echo Removing node_modules...
if exist "%INSTALL_DIR%frontend\node_modules" (
    rmdir /s /q "%INSTALL_DIR%frontend\node_modules"
    echo [OK] Node modules removed
)

echo.
echo ========================================
echo    Uninstallation Complete
echo ========================================
echo.
echo Note: Python and Node.js were not removed.
echo You can remove them manually if needed.
echo.
pause
