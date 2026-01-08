@echo off
chcp 65001 >nul
title PlateGate LPR - Installation
color 0A

echo ========================================
echo    PlateGate LPR System Installer
echo    Version 2.0
echo ========================================
echo.

:: Check admin rights
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [ERROR] Please run as Administrator
    pause
    exit /b 1
)

:: Set paths
set INSTALL_DIR=%~dp0
set PYTHON_DIR=%INSTALL_DIR%python
set VENV_DIR=%INSTALL_DIR%venv
set BACKEND_DIR=%INSTALL_DIR%backend
set FRONTEND_DIR=%INSTALL_DIR%frontend

echo [1/8] Checking Python installation...
echo ========================================

:: Check if Python exists
where python >nul 2>&1
if %errorLevel% neq 0 (
    echo [INFO] Python not found. Installing Python...
    echo.
    
    :: Download Python installer
    echo Downloading Python 3.11...
    powershell -Command "& {Invoke-WebRequest -Uri 'https://www.python.org/ftp/python/3.11.0/python-3.11.0-amd64.exe' -OutFile '%TEMP%\python_installer.exe'}"
    
    echo Installing Python...
    %TEMP%\python_installer.exe /quiet InstallAllUsers=1 PrependPath=1 Include_test=0
    
    :: Wait for installation
    timeout /t 10 /nobreak >nul
    
    :: Refresh environment
    call refreshenv >nul 2>&1
    
    del %TEMP%\python_installer.exe
) else (
    echo [OK] Python found
)

echo.
echo [2/8] Creating virtual environment...
echo ========================================
echo Progress: [##                    ] 10%%

cd /d %BACKEND_DIR%
if not exist "%VENV_DIR%" (
    python -m venv "%VENV_DIR%"
)

echo [OK] Virtual environment ready
echo Progress: [####                  ] 20%%

echo.
echo [3/8] Installing Python dependencies...
echo ========================================

call "%VENV_DIR%\Scripts\activate.bat"

echo Installing FastAPI and core packages...
pip install --quiet --upgrade pip
pip install --quiet fastapi uvicorn python-dotenv pydantic psutil httpx aiosqlite
echo Progress: [######                ] 30%%

echo Installing EasyOCR (this may take a while)...
pip install --quiet easyocr
echo Progress: [########              ] 40%%

echo Installing OpenCV...
pip install --quiet opencv-python-headless numpy pillow
echo Progress: [##########            ] 50%%

echo [OK] Python dependencies installed

echo.
echo [4/8] Checking Node.js installation...
echo ========================================
echo Progress: [############          ] 60%%

where node >nul 2>&1
if %errorLevel% neq 0 (
    echo [INFO] Node.js not found. Installing Node.js...
    
    :: Download Node.js installer
    powershell -Command "& {Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.10.0/node-v20.10.0-x64.msi' -OutFile '%TEMP%\node_installer.msi'}"
    
    msiexec /i %TEMP%\node_installer.msi /quiet /norestart
    
    timeout /t 10 /nobreak >nul
    call refreshenv >nul 2>&1
    
    del %TEMP%\node_installer.msi
) else (
    echo [OK] Node.js found
)

echo.
echo [5/8] Installing frontend dependencies...
echo ========================================
echo Progress: [##############        ] 70%%

cd /d %FRONTEND_DIR%
if exist "package.json" (
    call npm install --silent
    echo [OK] Frontend dependencies installed
) else (
    echo [SKIP] No package.json found
)

echo Progress: [################      ] 80%%

echo.
echo [6/8] Creating configuration files...
echo ========================================

:: Backend .env
if not exist "%BACKEND_DIR%\.env" (
    echo CORS_ORIGINS=*> "%BACKEND_DIR%\.env"
    echo [OK] Backend .env created
) else (
    echo [SKIP] Backend .env exists
)

:: Frontend .env
if not exist "%FRONTEND_DIR%\.env" (
    echo REACT_APP_BACKEND_URL=http://localhost:8001> "%FRONTEND_DIR%\.env"
    echo [OK] Frontend .env created
) else (
    echo [SKIP] Frontend .env exists
)

echo Progress: [##################    ] 90%%

echo.
echo [7/8] Downloading EasyOCR models...
echo ========================================

:: Pre-download EasyOCR models
python -c "import easyocr; reader = easyocr.Reader(['en'], gpu=False)" 2>nul
echo [OK] OCR models ready

echo Progress: [####################  ] 95%%

echo.
echo [8/8] Creating shortcuts...
echo ========================================

:: Create start script
echo @echo off> "%INSTALL_DIR%start.bat"
echo title PlateGate LPR Server>> "%INSTALL_DIR%start.bat"
echo cd /d "%INSTALL_DIR%">> "%INSTALL_DIR%start.bat"
echo call "%VENV_DIR%\Scripts\activate.bat">> "%INSTALL_DIR%start.bat"
echo start "Backend" cmd /c "cd backend && python -m uvicorn server:app --host 0.0.0.0 --port 8001">> "%INSTALL_DIR%start.bat"
echo timeout /t 3 /nobreak ^>nul>> "%INSTALL_DIR%start.bat"
echo start "Frontend" cmd /c "cd frontend && npm start">> "%INSTALL_DIR%start.bat"
echo echo.>> "%INSTALL_DIR%start.bat"
echo echo PlateGate is starting...>> "%INSTALL_DIR%start.bat"
echo echo Backend: http://localhost:8001>> "%INSTALL_DIR%start.bat"
echo echo Frontend: http://localhost:3000>> "%INSTALL_DIR%start.bat"
echo timeout /t 5 /nobreak ^>nul>> "%INSTALL_DIR%start.bat"
echo start http://localhost:3000>> "%INSTALL_DIR%start.bat"

echo [OK] Shortcuts created

echo Progress: [######################] 100%%

echo.
echo ========================================
echo    Installation Complete!
echo ========================================
echo.
echo To start PlateGate, run: start.bat
echo.
echo Backend URL: http://localhost:8001
echo Frontend URL: http://localhost:3000
echo LCD Display: http://localhost:3000/lcd
echo.
echo ========================================
pause
