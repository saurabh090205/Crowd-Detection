import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # Stream settings
    STREAM_URL = os.getenv("STREAM_URL", "http://192.0.0.4:8080/video")
    
    # Model settings
    MODEL_PATH = os.getenv("MODEL_PATH", "yolov8s.pt")
    CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.5"))
    
    # Video settings
    IMAGE_WIDTH = int(os.getenv("IMAGE_WIDTH", "1280"))
    IMAGE_HEIGHT = int(os.getenv("IMAGE_HEIGHT", "720"))
    
    # Data settings
    CSV_FILENAME = os.getenv("CSV_FILENAME", "crowd_data.csv")
    
    # Server settings
    HOST = os.getenv("HOST", "0.0.0.0")
    PORT = int(os.getenv("PORT", "8000"))
    
    # CORS settings
    CORS_ORIGINS = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173"
    ]

config = Config()
