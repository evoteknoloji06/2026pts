@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>&1
title PlateGate LPR - Kurulum
color 0A

echo.
echo  ========================================
echo     PlateGate LPR System Kurulum
echo     Versiyon 2.3 - OpenVINO + EasyOCR
echo  ========================================
echo.

:: Get script directory
set "ROOT_DIR=%~dp0"
set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "VENV_DIR=%BACKEND_DIR%\venv"

echo  Kurulum dizini: %ROOT_DIR%
echo.

:: Check admin rights
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo  [HATA] Yonetici olarak calistirin!
    echo  Sag tiklayin ve "Yonetici olarak calistir" secin.
    pause
    exit /b 1
)

:: Check directories exist
if not exist "%BACKEND_DIR%" (
    echo  [HATA] backend klasoru bulunamadi: %BACKEND_DIR%
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%" (
    echo  [HATA] frontend klasoru bulunamadi: %FRONTEND_DIR%
    pause
    exit /b 1
)

call :show_progress 0 "Baslatiliyor..."

echo.
echo  [1/7] Python kontrolu...
echo  ----------------------------------------
call :show_progress 5 "Python kontrol ediliyor..."

where python >nul 2>&1
if %errorLevel% neq 0 (
    echo  [BILGI] Python bulunamadi. Kuruluyor...
    
    echo  Python 3.11 indiriliyor...
    powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://www.python.org/ftp/python/3.11.0/python-3.11.0-amd64.exe' -OutFile '%TEMP%\python_installer.exe'}" 2>nul
    
    if not exist "%TEMP%\python_installer.exe" (
        echo  [HATA] Python indirilemedi. Internet baglantinizi kontrol edin.
        pause
        exit /b 1
    )
    
    echo  Python kuruluyor...
    "%TEMP%\python_installer.exe" /quiet InstallAllUsers=1 PrependPath=1 Include_test=0
    
    timeout /t 15 /nobreak >nul
    del "%TEMP%\python_installer.exe" 2>nul
    
    set "PATH=%PATH%;C:\Python311;C:\Python311\Scripts"
) else (
    echo  [OK] Python mevcut
)
call :show_progress 15 "Python hazir"

echo.
echo  [2/7] Sanal ortam olusturuluyor...
echo  ----------------------------------------
call :show_progress 20 "Sanal ortam olusturuluyor..."

cd /d "%BACKEND_DIR%"

if exist "%VENV_DIR%" (
    echo  [BILGI] Mevcut sanal ortam siliniyor...
    rmdir /s /q "%VENV_DIR%" 2>nul
    timeout /t 2 /nobreak >nul
)

echo  Sanal ortam olusturuluyor: %VENV_DIR%
python -m venv "%VENV_DIR%"
if %errorLevel% neq 0 (
    echo  [HATA] Sanal ortam olusturulamadi!
    pause
    exit /b 1
)

if not exist "%VENV_DIR%\Scripts\activate.bat" (
    echo  [HATA] Sanal ortam olusturulamadi - activate.bat bulunamadi!
    pause
    exit /b 1
)

call "%VENV_DIR%\Scripts\activate.bat"
echo  [OK] Sanal ortam hazir
call :show_progress 25 "Sanal ortam hazir"

echo.
echo  [3/7] pip guncelleniyor...
echo  ----------------------------------------
call :show_progress 28 "pip guncelleniyor..."

python -m pip install --upgrade pip --quiet 2>nul
echo  [OK] pip guncellendi
call :show_progress 30 "pip hazir"

echo.
echo  [4/7] Python paketleri kuruluyor...
echo  ----------------------------------------
call :show_progress 35 "Temel paketler kuruluyor..."

pip install --quiet fastapi uvicorn python-dotenv pydantic psutil httpx aiosqlite python-multipart 2>nul
if %errorLevel% neq 0 (
    echo  [UYARI] Bazi paketler kurulamadi, devam ediliyor...
)
call :show_progress 40 "FastAPI kuruldu"

pip install --quiet opencv-python-headless numpy pillow 2>nul
call :show_progress 45 "OpenCV kuruldu"

echo  OpenVINO kuruluyor (bu biraz zaman alabilir)...
pip install --quiet openvino 2>nul
call :show_progress 55 "OpenVINO kuruldu"

echo  EasyOCR kuruluyor (bu biraz zaman alabilir)...
pip install --quiet easyocr 2>nul
call :show_progress 65 "EasyOCR kuruldu"

pip install --quiet openpyxl 2>nul
call :show_progress 68 "Excel destegi eklendi"

echo  [OK] Python paketleri kuruldu

echo.
echo  [5/7] OCR modelleri indiriliyor...
echo  ----------------------------------------
call :show_progress 70 "OCR modelleri indiriliyor..."

python -c "import easyocr; reader = easyocr.Reader(['en'], gpu=False, verbose=False)" 2>nul
echo  [OK] OCR modelleri hazir
call :show_progress 75 "OCR modelleri hazir"

echo.
echo  [6/7] Node.js kontrolu...
echo  ----------------------------------------
call :show_progress 78 "Node.js kontrol ediliyor..."

where node >nul 2>&1
if %errorLevel% neq 0 (
    echo  [BILGI] Node.js bulunamadi. Kuruluyor...
    
    powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.10.0/node-v20.10.0-x64.msi' -OutFile '%TEMP%\node_installer.msi'}" 2>nul
    
    if not exist "%TEMP%\node_installer.msi" (
        echo  [HATA] Node.js indirilemedi.
        pause
        exit /b 1
    )
    
    msiexec /i "%TEMP%\node_installer.msi" /quiet /norestart
    timeout /t 10 /nobreak >nul
    del "%TEMP%\node_installer.msi" 2>nul
    
    set "PATH=%PATH%;C:\Program Files\nodejs"
) else (
    echo  [OK] Node.js mevcut
)
call :show_progress 82 "Node.js hazir"

echo.
echo  [7/7] Frontend bagimliliklari kuruluyor...
echo  ----------------------------------------
call :show_progress 85 "Frontend kuruluyor..."

cd /d "%FRONTEND_DIR%"
if exist "package.json" (
    :: Delete old node_modules if exists for clean install
    if exist "node_modules" (
        echo  Eski node_modules siliniyor...
        rmdir /s /q "node_modules" 2>nul
        timeout /t 2 /nobreak >nul
    )
    if exist "package-lock.json" del /f "package-lock.json" 2>nul
    
    :: Check if yarn is available, otherwise use npm
    where yarn >nul 2>&1
    if %errorLevel% equ 0 (
        echo  Yarn ile kuruluyor...
        call yarn install 2>nul
    ) else (
        echo  NPM ile kuruluyor...
        call npm install --legacy-peer-deps 2>nul
    )
    echo  [OK] Frontend bagimliliklari kuruldu
) else (
    echo  [UYARI] package.json bulunamadi
)
call :show_progress 95 "Frontend hazir"

echo.
echo  Yapilandirma dosyalari kontrol ediliyor...
echo  ----------------------------------------

if not exist "%BACKEND_DIR%\.env" (
    echo CORS_ORIGINS=*> "%BACKEND_DIR%\.env"
    echo  [OK] Backend .env olusturuldu
)

if not exist "%FRONTEND_DIR%\.env" (
    echo REACT_APP_BACKEND_URL=http://localhost:8001> "%FRONTEND_DIR%\.env"
    echo  [OK] Frontend .env olusturuldu
)

call :show_progress 100 "Kurulum tamamlandi"

echo.
echo  ========================================
echo     KURULUM BASARIYLA TAMAMLANDI!
echo  ========================================
echo.
echo  Sistemi baslatmak icin: start.bat
echo  Sistemi durdurmak icin: stop.bat
echo.
echo  Backend URL: http://localhost:8001
echo  Frontend URL: http://localhost:3000
echo  LCD Display: http://localhost:3000/lcd
echo.
echo  ========================================
echo.
echo  Cikmak icin bir tusa basin...
pause >nul
exit /b 0

:show_progress
set "PERCENT=%~1"
set "MSG=%~2"
set /a "BARS=%PERCENT% / 5"
set "BAR="
for /L %%i in (1,1,%BARS%) do set "BAR=!BAR!#"
for /L %%i in (!BARS!,1,19) do set "BAR=!BAR! "
echo  [!BAR!] %PERCENT%%% - %MSG%
goto :eof
