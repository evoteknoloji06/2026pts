@echo off
chcp 65001 >nul
title PlateGate LPR - Server
color 0B

echo ========================================
echo    PlateGate LPR System
echo    Version 2.0
echo ========================================
echo.

set INSTALL_DIR=%~dp0
set VENV_DIR=%INSTALL_DIR%venv
set BACKEND_DIR=%INSTALL_DIR%backend
set FRONTEND_DIR=%INSTALL_DIR%frontend

:: Check virtual environment
if not exist "%VENV_DIR%\Scripts\activate.bat" (
    echo [ERROR] Virtual environment not found.
    echo Please run install.bat first.
    pause
    exit /b 1
)

:: Activate venv
call "%VENV_DIR%\Scripts\activate.bat"

echo Starting PlateGate services...
echo.

:: Start Backend
echo [1/2] Starting Backend Server...
cd /d "%BACKEND_DIR%"
start "PlateGate Backend" cmd /k "title PlateGate Backend && python -m uvicorn server:app --host 0.0.0.0 --port 8001 --reload"

:: Wait for backend
echo Waiting for backend to start...
timeout /t 5 /nobreak >nul

:: Check backend
curl -s http://localhost:8001/api/ >nul 2>&1
if %errorLevel% neq 0 (
    echo [WARNING] Backend may not be ready yet
) else (
    echo [OK] Backend is running
)

:: Start Frontend
echo.
echo [2/2] Starting Frontend Server...
cd /d "%FRONTEND_DIR%"
start "PlateGate Frontend" cmd /k "title PlateGate Frontend && npm start"

echo.
echo ========================================
echo    PlateGate is starting...
echo ========================================
echo.
echo Backend:  http://localhost:8001
echo Frontend: http://localhost:3000
echo LCD:      http://localhost:3000/lcd
echo API Docs: http://localhost:8001/docs
echo.
echo Press any key to open browser...
pause >nul

start http://localhost:3000
