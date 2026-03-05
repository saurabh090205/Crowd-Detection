"""
Database module for CrowdVision AI
Implements MySQL connection and ORM models
"""
import os
from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, Float, String, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from dotenv import load_dotenv

load_dotenv()

# Database configuration
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "mysql+pymysql://root:password@localhost:3306/crowdvision_db"
)

# Create engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=3600,
    echo=False
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models
Base = declarative_base()


# ==================== PHASE 1: DATABASE SCHEMA ====================

class LocationsGrid(Base):
    """
    Stores static metadata about monitoring locations and grid zones
    Normalized to 3NF
    """
    __tablename__ = "locations_grid"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    station_name = Column(String(100), nullable=False, index=True)
    grid_zone_id = Column(String(50), nullable=False, unique=True, index=True)
    grid_x_start = Column(Integer, nullable=False)
    grid_y_start = Column(Integer, nullable=False)
    grid_x_end = Column(Integer, nullable=False)
    grid_y_end = Column(Integer, nullable=False)
    max_capacity = Column(Integer, nullable=False)
    area_sqm = Column(Float, nullable=False)
    location_type = Column(String(50))  # e.g., 'entrance', 'platform', 'waiting_area'
    latitude = Column(Float)
    longitude = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    historical_footfall = relationship("HistoricalFootfall", back_populates="location")
    live_metrics = relationship("LiveMetrics", back_populates="location")


class HistoricalFootfall(Base):
    """
    Stores historical tabular data for ML training
    Optimized for fast read/write with proper indexing
    """
    __tablename__ = "historical_footfall"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    grid_id = Column(String(50), ForeignKey("locations_grid.grid_zone_id"), nullable=False, index=True)
    total_count = Column(Integer, nullable=False)
    unique_tracked = Column(Integer, nullable=False)
    density = Column(Float, nullable=False)
    density_level = Column(String(20))  # LOW, MEDIUM, HIGH
    fps = Column(Float)
    
    # Weather data
    temperature = Column(Float)
    weather_status = Column(String(50))  # e.g., 'clear', 'rain', 'cloudy'
    humidity = Column(Float)
    wind_speed = Column(Float)
    
    # Event flags
    special_event_flag = Column(Boolean, default=False)
    event_name = Column(String(200))
    is_holiday = Column(Boolean, default=False)
    is_weekend = Column(Boolean, default=False)
    
    # Time features for ML
    hour_of_day = Column(Integer)
    day_of_week = Column(Integer)
    day_of_month = Column(Integer)
    month = Column(Integer)
    
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    
    # Relationships
    location = relationship("LocationsGrid", back_populates="historical_footfall")


class LiveMetrics(Base):
    """
    Lightweight table for real-time YOLO counts
    Data is archived to HistoricalFootfall periodically
    """
    __tablename__ = "live_metrics"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    grid_id = Column(String(50), ForeignKey("locations_grid.grid_zone_id"), nullable=False, index=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    current_count = Column(Integer, nullable=False)
    unique_tracked = Column(Integer, nullable=False)
    density = Column(Float, nullable=False)
    density_level = Column(String(20))
    fps = Column(Float)
    
    # Detection details (JSON stored as text)
    detections_json = Column(Text)  # Stores bounding boxes and IDs
    
    # Status flags
    is_archived = Column(Boolean, default=False, index=True)
    archived_at = Column(DateTime)
    
    # Relationships
    location = relationship("LocationsGrid", back_populates="live_metrics")


class PredictionCache(Base):
    """
    Stores ML predictions for quick retrieval
    """
    __tablename__ = "prediction_cache"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    grid_id = Column(String(50), nullable=False, index=True)
    prediction_timestamp = Column(DateTime, nullable=False, index=True)
    predicted_for_timestamp = Column(DateTime, nullable=False, index=True)
    predicted_count = Column(Integer, nullable=False)
    confidence_score = Column(Float)
    model_version = Column(String(50))
    
    # Input features used
    current_count = Column(Integer)
    temperature = Column(Float)
    weather_status = Column(String(50))
    historical_avg = Column(Float)
    
    created_at = Column(DateTime, default=datetime.utcnow)


class WeatherData(Base):
    """
    Stores weather data from OpenWeatherMap API
    """
    __tablename__ = "weather_data"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    temperature = Column(Float)
    feels_like = Column(Float)
    temp_min = Column(Float)
    temp_max = Column(Float)
    pressure = Column(Integer)
    humidity = Column(Integer)
    weather_main = Column(String(50))  # e.g., 'Clear', 'Rain'
    weather_description = Column(String(200))
    clouds = Column(Integer)
    wind_speed = Column(Float)
    wind_deg = Column(Integer)
    rain_1h = Column(Float)  # Rain volume for last 1 hour
    rain_3h = Column(Float)  # Rain volume for last 3 hours
    created_at = Column(DateTime, default=datetime.utcnow)


class SystemLogs(Base):
    """
    Stores system logs and events
    """
    __tablename__ = "system_logs"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    log_level = Column(String(20), nullable=False)  # INFO, WARNING, ERROR
    message = Column(Text, nullable=False)
    source = Column(String(100))  # e.g., 'vision_service', 'prediction_service'
    details = Column(Text)  # JSON string with additional details


# ==================== DATABASE UTILITIES ====================

def get_db():
    """
    Dependency for FastAPI to get database session
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_database():
    """
    Initialize database tables
    """
    try:
        Base.metadata.create_all(bind=engine)
        print("✅ Database tables created successfully")
        return True
    except Exception as e:
        print(f"❌ Error creating database tables: {e}")
        return False


def seed_default_location():
    """
    Seed database with default location data
    """
    db = SessionLocal()
    try:
        # Check if location already exists
        existing = db.query(LocationsGrid).filter_by(grid_zone_id="MAIN_ZONE_01").first()
        if existing:
            print("Default location already exists")
            return
        
        # Create default location
        default_location = LocationsGrid(
            station_name="Main Monitoring Station",
            grid_zone_id="MAIN_ZONE_01",
            grid_x_start=0,
            grid_y_start=0,
            grid_x_end=1280,
            grid_y_end=720,
            max_capacity=100,
            area_sqm=50.0,
            location_type="main_area",
            latitude=0.0,
            longitude=0.0
        )
        
        db.add(default_location)
        db.commit()
        print("✅ Default location seeded successfully")
    except Exception as e:
        print(f"❌ Error seeding default location: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    print("Initializing CrowdVision AI Database...")
    if init_database():
        seed_default_location()
        print("Database setup complete!")
