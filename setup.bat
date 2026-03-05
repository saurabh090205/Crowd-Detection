@echo off
echo ========================================
echo  CrowdVision AI - Setup Script
echo ========================================
echo.

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed. Please install Python 3.8 or higher.
    pause
    exit /b 1
)
echo [OK] Python found

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed. Please install Node.js 16 or higher.
    pause
    exit /b 1
)
echo [OK] Node.js found

REM Setup Python backend
echo.
echo Setting up Python backend...
cd backend

REM Create virtual environment
if not exist venv (
    python -m venv venv
    echo [OK] Virtual environment created
)

REM Activate and install dependencies
call venv\Scripts\activate.bat
pip install -r requirements.txt
echo [OK] Python dependencies installed

cd ..

REM Setup React frontend
echo.
echo Setting up React frontend...
call npm install
echo [OK] Node.js dependencies installed

echo.
echo ========================================
echo  Setup Complete!
echo ========================================
echo.
echo To start the application:
echo.
echo 1. Start Backend (Terminal 1):
echo    start-backend.bat
echo.
echo 2. Start Frontend (Terminal 2):
echo    start-frontend.bat
echo.
echo 3. Open http://localhost:3000 in your browser
echo.
pause
