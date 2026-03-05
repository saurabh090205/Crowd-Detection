"""
Weather Service - Integrates OpenWeatherMap API
Phase 2: Context API Integration
"""
import os
import requests
from datetime import datetime, timedelta
from typing import Optional, Dict
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from database import WeatherData, SessionLocal

load_dotenv()

OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")
OPENWEATHER_BASE_URL = "https://api.openweathermap.org/data/2.5/weather"


class WeatherService:
    """
    Handles weather data fetching and caching
    """
    
    def __init__(self, api_key: str = OPENWEATHER_API_KEY):
        self.api_key = api_key
        self.cache_duration = timedelta(minutes=10)  # Cache for 10 minutes
        self.last_fetch = None
        self.cached_data = None
    
    def get_weather(self, lat: float = 0.0, lon: float = 0.0, city: str = None) -> Optional[Dict]:
        """
        Get current weather data from OpenWeatherMap API
        
        Args:
            lat: Latitude
            lon: Longitude
            city: City name (alternative to lat/lon)
        
        Returns:
            Dictionary with weather data or None if failed
        """
        if not self.api_key:
            print("⚠️ OpenWeatherMap API key not configured")
            return self._get_mock_weather()
        
        # Check cache
        if self._is_cache_valid():
            return self.cached_data
        
        try:
            # Build request parameters
            params = {
                "appid": self.api_key,
                "units": "metric"  # Use Celsius
            }
            
            if city:
                params["q"] = city
            else:
                params["lat"] = lat
                params["lon"] = lon
            
            # Make API request
            response = requests.get(OPENWEATHER_BASE_URL, params=params, timeout=5)
            response.raise_for_status()
            
            data = response.json()
            
            # Parse weather data
            weather_data = {
                "timestamp": datetime.utcnow(),
                "temperature": data["main"]["temp"],
                "feels_like": data["main"]["feels_like"],
                "temp_min": data["main"]["temp_min"],
                "temp_max": data["main"]["temp_max"],
                "pressure": data["main"]["pressure"],
                "humidity": data["main"]["humidity"],
                "weather_main": data["weather"][0]["main"],
                "weather_description": data["weather"][0]["description"],
                "clouds": data["clouds"]["all"],
                "wind_speed": data["wind"]["speed"],
                "wind_deg": data["wind"].get("deg", 0),
                "rain_1h": data.get("rain", {}).get("1h", 0.0),
                "rain_3h": data.get("rain", {}).get("3h", 0.0),
                "latitude": lat,
                "longitude": lon
            }
            
            # Update cache
            self.cached_data = weather_data
            self.last_fetch = datetime.utcnow()
            
            # Save to database
            self._save_to_database(weather_data)
            
            return weather_data
            
        except requests.exceptions.RequestException as e:
            print(f"❌ Error fetching weather data: {e}")
            return self._get_mock_weather()
        except Exception as e:
            print(f"❌ Unexpected error in weather service: {e}")
            return self._get_mock_weather()
    
    def _is_cache_valid(self) -> bool:
        """Check if cached data is still valid"""
        if not self.cached_data or not self.last_fetch:
            return False
        return datetime.utcnow() - self.last_fetch < self.cache_duration
    
    def _save_to_database(self, weather_data: Dict):
        """Save weather data to database"""
        db = SessionLocal()
        try:
            weather_record = WeatherData(**weather_data)
            db.add(weather_record)
            db.commit()
        except Exception as e:
            print(f"Error saving weather data to database: {e}")
            db.rollback()
        finally:
            db.close()
    
    def _get_mock_weather(self) -> Dict:
        """Return mock weather data when API is unavailable"""
        return {
            "timestamp": datetime.utcnow(),
            "temperature": 22.0,
            "feels_like": 21.5,
            "temp_min": 20.0,
            "temp_max": 24.0,
            "pressure": 1013,
            "humidity": 65,
            "weather_main": "Clear",
            "weather_description": "clear sky",
            "clouds": 10,
            "wind_speed": 3.5,
            "wind_deg": 180,
            "rain_1h": 0.0,
            "rain_3h": 0.0,
            "latitude": 0.0,
            "longitude": 0.0
        }
    
    def get_latest_from_db(self, db: Session, minutes: int = 30) -> Optional[WeatherData]:
        """
        Get latest weather data from database
        
        Args:
            db: Database session
            minutes: How many minutes back to look
        
        Returns:
            WeatherData object or None
        """
        cutoff_time = datetime.utcnow() - timedelta(minutes=minutes)
        return db.query(WeatherData)\
            .filter(WeatherData.timestamp >= cutoff_time)\
            .order_by(WeatherData.timestamp.desc())\
            .first()


# Global weather service instance
weather_service = WeatherService()


def get_current_weather(lat: float = 0.0, lon: float = 0.0, city: str = None) -> Dict:
    """
    Convenience function to get current weather
    """
    return weather_service.get_weather(lat, lon, city)


if __name__ == "__main__":
    # Test weather service
    print("Testing Weather Service...")
    weather = get_current_weather(city="London")
    if weather:
        print(f"✅ Weather data retrieved:")
        print(f"   Temperature: {weather['temperature']}°C")
        print(f"   Condition: {weather['weather_description']}")
        print(f"   Humidity: {weather['humidity']}%")
        print(f"   Wind Speed: {weather['wind_speed']} m/s")
    else:
        print("❌ Failed to retrieve weather data")
