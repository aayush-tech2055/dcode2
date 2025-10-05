@echo off
REM ==========================================
REM 🌍 UNIVERSAL DEVICE SETUP (WINDOWS)
REM ==========================================
REM This script ensures the project works on ANY Windows device

echo 🚀 Mentorship Matching App - Universal Setup
echo ================================================

REM Check if PowerShell is available
powershell -Command "Get-Host" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] PowerShell is required for this setup
    echo Please install PowerShell or run the manual setup steps
    pause
    exit /b 1
)

echo [INFO] PowerShell detected - proceeding with enhanced setup

REM Detect system information
echo [INFO] Detecting system configuration...
for /f "tokens=2 delims==" %%i in ('wmic computersystem get TotalPhysicalMemory /value ^| find "="') do set TOTAL_RAM=%%i
for /f "tokens=3 delims=" %%i in ('wmic csproduct get IdentifyingNumber ^| findstr /r "^"') do set SERIAL=%%i

echo [INFO] Total RAM: %TOTAL_RAM:~0,-3% MB
echo [INFO] Computer: %COMPUTERNAME%

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed
    echo Please download and install Node.js 18+ from https://nodejs.org/
    echo After installation, run this script again
    pause
    exit /b 1
)
echo [SUCCESS] Node.js found: 
node --version

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed
    echo Please download and install Python 3.8+ from https://python.org/
    echo After installation, run this script again
    pause
    exit /b 1
)
echo [SUCCESS] Python found: 
python --version

REM Check if Git is installed
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARNING] Git is not installed
    echo While not required, Git is recommended for version control
)

REM Detect network configuration
echo [INFO] Detecting network configuration...
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /i "IPv4"') do (
    set IP=%%i
    set IP=!IP: =!
    echo [INFO] Local IP Address: !IP!
    echo !IP! > .device-ip-windows
)

REM Create directories
echo [INFO] Creating necessary directories...
if not exist server\uploads\avatars mkdir server\uploads\avatars
if not exist server\uploads\chat mkdir server\uploads\chat
if not exist logs mkdir logs
if not exist .git mkdir .git

REM Install dependencies
echo [INFO] Installing dependencies...

echo [INFO] Installing root dependencies...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to 설치 root dependencies
    pause
    exit /b 1
)

echo [INFO] Installing server dependencies...
cd server
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install server dependencies
    pause
    exit /b 1
)
cd ..

echo [INFO] Installing client dependencies...
cd client
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install client dependencies
    pause
    exit /b 1
)
cd ..

echo [INFO] Installing Python dependencies...
cd matching
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install Python dependencies
    pause
    exit /b 1
)
cd ..

echo [SUCCESS] All dependencies installed!

REM Create environment files with auto-detected IP
set /p DEVICE_IP=<.device-ip-windows
if "%DEVICE_IP%"=="" set DEVICE_IP=localhost

echo [INFO] Creating environment files for %DEVICE_IP%...

REM Server environment
if not exist server\.env (
    echo [INFO] Creating server/.env...
    echo # Auto-generated for Windows %COMPUTERNAME% > server\.env
    echo MONGODB_URI=mongodb://localhost:27017/mentorship-app >> server\.env
    echo PORT=3001 >> server\.env
    echo NODE_ENV=development >> server\.env
    echo CLIENT_URL=http://%DEVICE_IP%:3000 >> server\.env
    echo JWT_SECRET=%random%%random%%random% >> server\.env
    echo SESSION_SECRET=%random%%random%%random% >> server\.env
    echo GITHUB_CLIENT_ID=your-github-client-id >> server\.env
    echo GITHUB_CLIENT_SECRET=your-github-client-secret >> server\.env
    echo GOOGLE_CLIENT_ID=your-google-client-id >> server\.env
    echo GOOGLE_CLIENT_SECRET=your-google-client-secret >> server\.env
    echo [SUCCESS] server/.env created
) else (
    echo [SUCCESS] server/.env already exists
)

REM Client environment
if not exist client\.env.local (
    echo [INFO] Creating client/.env.local...
    echo # Auto-generated for Windows %COMPUTERNAME% > client\.env.local
    echo NEXT_PUBLIC_API_URL=http://%DEVICE_IP%:3001/api >> client\.env.local
    echo NEXT_PUBLIC_SOCKET_URL=http://%DEVICE_IP%:3001 >> client\.env.local
    echo NEXT_PUBLIC_GITHUB_CLIENT_ID=your-github-client-id >> client\.env.local
    echo NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id >> client\.env.local
    echo NEXT_PUBLIC_APP_NAME=Mentorship Matching App >> client\.env.local
    echo NEXT_PUBLIC_APP_URL=http://%DEVICE_IP%:3000 >> client\.env.local
    echo [SUCCESS] client/.env.local created
) else (
    echo [SUCCESS] client/.env.local already exists
)

REM Check Docker availability
docker --version >nul 2>&1
if %errorlevel% equ 0 (
    echo [SUCCESS] Docker detected - containerized deployment available
    echo [INFO] You can use: docker-compose up --build
) else (
    echo [WARNING] Docker not detected - manual deployment only
    echo [INFO] For easier deployment, install Docker Desktop from https://docker.com/
)

REM Create Windows-specific start scripts
echo [INFO] Creating Windows start scripts...

echo @echo off > start-all-windows.bat
echo REM 🚀 Start all services >> start-all-windows.bat
echo echo Starting Mentorship Matching App... >> start-all-windows.bat
echo. >> start-all-windows.bat
echo echo [INFO] Starting Backend Server... >> start-all-windows.bat
echo start /b cd server ^& npm run dev >> start-all-windows.bat
echo timeout /t 3 /nobreak ^>nul >> start-all-windows.bat
echo. >> start-all-windows.bat
echo echo [INFO] Starting Matching Service... >> start-all-windows.bat
echo start /b cd matching ^& venv\Scripts\activate.bat ^& python app.py >> start-all-windows.bat
echo timeout /t 3 /nobreak ^>nul >> start-all-windows.bat
echo. >> start-all-windows.bat
echo echo [INFO] Starting Frontend... >> start-all-windows.bat
echo start /b cd client ^& npm run dev >> start-all-windows.bat
echo. >> start-all-windows.bat
echo echo [SUCCESS] All services started! >> start-all-windows.bat
echo echo Frontend: http://%DEVICE_IP%:3000 >> start-all-windows.bat
echo echo Backend: http://%DEVICE_IP%:3001 >> start-all-windows.bat
echo echo matching: http://%DEVICE_IP%:3002 >> start-all-windows.bat
echo echo. >> start-all-windows.bat
echo echo Press any key to view logs... >> start-all-windows.bat
echo pause ^>nul >> start-all-windows.bat
echo tail -f logs/*.log 2^nul ^|^| echo "Use: node monitor.js for live logs" >> start-all-windows.bat

REM Create monitoring script
echo [INFO] Creating monitoring script...
echo const fs = require('fs') > monitor.js
echo const path = require('path') >> monitor.js
echo. >> monitor.js
echo function monitorLogs() { >> monitor.js
echo   const logFiles = ['logs/frontend.log', 'logs/backend.log', 'logs/matching.log'] >> monitor.js
echo   let positions = {} >> monitor.js
echo. >> monitor.js
echo   setInterval(() =^> { >> monitor.js
echo     logFiles.forEach(file =^> { >> monitor.js
echo       if (fs.existsSync(file)) { >> monitor.js
echo         const stat = fs.statSync(file) >> monitor.js
echo         const position = positions[file] ^|^| 0 >> monitor.js
echo         if (position ^< stat.size) { >> monitor.js
echo           const stream = fs.createReadStream(file, {start: position}) >> monitor.js
echo           stream.on('data', data =^> { >> monitor.js
echo             process.stdout.write(`[${file}] ` + data) >> monitor.js
echo           }) >> monitor.js
echo           positions[file] = stat.size >> monitor.js
echo         } >> monitor.js
echo       } >> monitor.js
echo     }) >> monitor.js
echo   }, 1000) >> monitor.js
echo } >> monitor.js
echo. >> monitor.js
echo monitorLogs() >> monitor.js

echo [SUCCESS] Setup completed successfully!
echo.
echo ================================================
echo 🎉 SETUP COMPLETE!
echo ================================================
echo.
echo 📱 ACCESS YOUR APPLICATION:
echo    Frontend: http://%DEVICE_IP%:3000
echo    Backend:  http://%DEVICE_IP%:3001
echo    Matching: http://%DEVICE_IP%:3002
echo.
echo 🚀 START OPTIONS:
echo    1. Manual: start-all-windows.bat
echo    2. Docker:  docker-compose up --build
echo    3. Watch logs: node monitor.js
echo.
echo 📋 NEXT STEPS:
echo    1. Update OAuth credentials in environment files
echo    2. Start services: start-all-windows.bat
echo    3. Open http://%DEVICE_IP%:3000 in your browser
echo.
echo 🌐 NETWORK ACCESS:
echo    Your app is accessible from other devices on your network!
echo    Share the URLs with teammates or access from your phone.
echo.
echo [SUCCESS] Happy coding! 🎉

REM Cleanup
del .device-ip-windows >nul 2>&1

pause
