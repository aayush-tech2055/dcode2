@echo off
REM Mentorship Matching App - Windows Setup Script

echo 🚀 Setting up Mentorship Matching App...

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)
echo [SUCCESS] Node.js is installed

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed. Please install Python 3.8+ from https://python.org/
    pause
    exit /b 1
)
echo [SUCCESS] Python is installed

REM Install dependencies
echo [INFO] Installing root dependencies...
call npm install

echo [INFO] Installing server dependencies...
cd server
call npm install
cd ..

echo [INFO] Installing client dependencies...
cd client
call npm install
cd ..

echo [INFO] Installing Python dependencies...
cd matching
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt
cd ..

echo [SUCCESS] All dependencies installed

REM Setup environment files
echo [INFO] Setting up environment files...

if not exist server\.env (
    copy server\env.example server\.env
    echo [SUCCESS] Created server\.env file
    echo [WARNING] Please edit server\.env with your configuration
) else (
    echo [SUCCESS] server\.env already exists
)

if not exist client\.env.local (
    copy client\env.example client\.env.local
    echo [SUCCESS] Created client\.env.local file
    echo [WARNING] Please edit client\.env.local with your configuration
) else (
    echo [SUCCESS] client\.env.local already exists
)

REM Create necessary directories
echo [INFO] Creating necessary directories...
if not exist server\uploads\avatars mkdir server\uploads\avatars
if not exist server\uploads\chat mkdir server\uploads\chat
if not exist logs mkdir logs

echo [SUCCESS] Directories created

echo [SUCCESS] Setup completed successfully!
echo.
echo [INFO] Next steps:
echo 1. Edit server\.env with your MongoDB URI and OAuth credentials
echo 2. Edit client\.env.local with your API URLs
echo 3. Start the development servers:
echo    - Backend: cd server ^&^& npm run dev
echo    - Frontend: cd client ^&^& npm run dev
echo    - Matching: cd matching ^&^& python app.py
echo.
echo [INFO] Or use Docker: docker-compose up --build
echo.
echo [SUCCESS] Happy coding! 🎉
pause
