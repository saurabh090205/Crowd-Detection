@echo off
echo Starting CrowdVision AI Backend...

cd backend

if exist venv\Scripts\activate.bat (
    call venv\Scripts\activate.bat
    python server.py
) else (
    echo Virtual environment not found. Run setup first.
    pause
)
