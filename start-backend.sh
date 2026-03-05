#!/bin/bash

echo "🚀 Starting CrowdVision AI Backend..."

cd backend

# Activate virtual environment
if [ -d "venv" ]; then
    source venv/bin/activate || source venv/Scripts/activate
else
    echo "❌ Virtual environment not found. Run setup.sh first."
    exit 1
fi

# Start FastAPI server
python server.py
