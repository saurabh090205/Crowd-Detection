"""
Prediction Service - ML Model for Crowd Forecasting
Phase 2: Prediction with XGBoost
"""
import os
import pickle
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

try:
    import xgboost as xgb
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("⚠️ XGBoost not installed. Using fallback prediction model.")

from database import HistoricalFootfall, PredictionCache, SessionLocal


class PredictionService:
    """
    Handles crowd prediction using XGBoost or fallback statistical model
    """
    
    def __init__(self, model_path: str = "models/crowd_predictor.pkl"):
        self.model_path = model_path
        self.model = None
        self.model_version = "1.0.0"
        self.is_trained = False
        
        # Try to load existing model
        if os.path.exists(model_path):
            self.load_model()
    
    def prepare_features(
        self,
        current_count: int,
        temperature: float,
        weather_status: str,
        historical_avg: float,
        hour: int,
        day_of_week: int,
        is_weekend: bool,
        humidity: float = 50.0,
        wind_speed: float = 0.0
    ) -> np.ndarray:
        """
        Prepare feature vector for prediction
        
        Features:
        - current_count: Current people count
        - temperature: Current temperature in Celsius
        - weather_encoded: Encoded weather status (0=clear, 1=cloudy, 2=rain)
        - historical_avg: Historical average for this hour
        - hour: Hour of day (0-23)
        - day_of_week: Day of week (0=Monday, 6=Sunday)
        - is_weekend: Boolean (0 or 1)
        - humidity: Humidity percentage
        - wind_speed: Wind speed in m/s
        """
        # Encode weather status
        weather_encoding = {
            "clear": 0,
            "clouds": 1,
            "cloudy": 1,
            "rain": 2,
            "drizzle": 2,
            "thunderstorm": 3,
            "snow": 4,
            "mist": 1,
            "fog": 1
        }
        weather_encoded = weather_encoding.get(weather_status.lower(), 0)
        
        features = np.array([
            current_count,
            temperature,
            weather_encoded,
            historical_avg,
            hour,
            day_of_week,
            int(is_weekend),
            humidity,
            wind_speed
        ]).reshape(1, -1)
        
        return features
    
    def predict(
        self,
        current_count: int,
        temperature: float,
        weather_status: str,
        historical_avg: float,
        hours_ahead: int = 2,
        **kwargs
    ) -> Dict:
        """
        Predict crowd count for future hours
        
        Args:
            current_count: Current people count
            temperature: Current temperature
            weather_status: Current weather condition
            historical_avg: Historical average for this time
            hours_ahead: How many hours to predict ahead (default: 2)
        
        Returns:
            Dictionary with prediction results
        """
        now = datetime.now()
        target_time = now + timedelta(hours=hours_ahead)
        
        # Prepare features
        features = self.prepare_features(
            current_count=current_count,
            temperature=temperature,
            weather_status=weather_status,
            historical_avg=historical_avg,
            hour=target_time.hour,
            day_of_week=target_time.weekday(),
            is_weekend=target_time.weekday() >= 5,
            humidity=kwargs.get('humidity', 50.0),
            wind_speed=kwargs.get('wind_speed', 0.0)
        )
        
        # Make prediction
        if self.is_trained and self.model is not None:
            try:
                predicted_count = int(self.model.predict(features)[0])
                confidence = 0.85  # Model confidence
                method = "xgboost" if XGBOOST_AVAILABLE else "trained_model"
            except Exception as e:
                print(f"Error in model prediction: {e}")
                predicted_count, confidence, method = self._fallback_prediction(
                    current_count, historical_avg, hours_ahead
                )
        else:
            predicted_count, confidence, method = self._fallback_prediction(
                current_count, historical_avg, hours_ahead
            )
        
        return {
            "predicted_count": predicted_count,
            "confidence": confidence,
            "prediction_for": target_time.isoformat(),
            "hours_ahead": hours_ahead,
            "method": method,
            "model_version": self.model_version,
            "features_used": {
                "current_count": current_count,
                "temperature": temperature,
                "weather_status": weather_status,
                "historical_avg": historical_avg
            }
        }
    
    def _fallback_prediction(
        self,
        current_count: int,
        historical_avg: float,
        hours_ahead: int
    ) -> tuple:
        """
        Fallback statistical prediction when ML model is not available
        Uses weighted average and time-based trends
        """
        # Weight current count more heavily for near-term predictions
        weight_current = max(0.3, 1.0 - (hours_ahead * 0.15))
        weight_historical = 1.0 - weight_current
        
        # Simple weighted prediction
        predicted_count = int(
            (current_count * weight_current) + (historical_avg * weight_historical)
        )
        
        # Add some randomness for realism (±10%)
        variation = np.random.uniform(-0.1, 0.1)
        predicted_count = int(predicted_count * (1 + variation))
        
        # Ensure non-negative
        predicted_count = max(0, predicted_count)
        
        confidence = 0.65  # Lower confidence for statistical method
        method = "statistical_fallback"
        
        return predicted_count, confidence, method
    
    def train_model(self, db: Session, min_samples: int = 100):
        """
        Train XGBoost model on historical data
        
        Args:
            db: Database session
            min_samples: Minimum number of samples required for training
        """
        if not XGBOOST_AVAILABLE:
            print("⚠️ XGBoost not available. Cannot train model.")
            return False
        
        try:
            # Fetch historical data
            historical_data = db.query(HistoricalFootfall)\
                .order_by(HistoricalFootfall.timestamp.desc())\
                .limit(10000)\
                .all()
            
            if len(historical_data) < min_samples:
                print(f"⚠️ Not enough data for training. Need {min_samples}, have {len(historical_data)}")
                return False
            
            # Prepare training data
            X_list = []
            y_list = []
            
            for i in range(len(historical_data) - 1):
                current = historical_data[i]
                future = historical_data[i + 1]
                
                # Calculate time difference
                time_diff = (future.timestamp - current.timestamp).total_seconds() / 3600
                if time_diff > 3:  # Skip if gap is too large
                    continue
                
                # Prepare features
                features = self.prepare_features(
                    current_count=current.total_count,
                    temperature=current.temperature or 20.0,
                    weather_status=current.weather_status or "clear",
                    historical_avg=current.total_count,  # Simplified
                    hour=future.hour_of_day,
                    day_of_week=future.day_of_week,
                    is_weekend=future.is_weekend,
                    humidity=current.humidity or 50.0,
                    wind_speed=current.wind_speed or 0.0
                )
                
                X_list.append(features[0])
                y_list.append(future.total_count)
            
            if len(X_list) < min_samples:
                print(f"⚠️ Not enough valid training samples: {len(X_list)}")
                return False
            
            X = np.array(X_list)
            y = np.array(y_list)
            
            # Train XGBoost model
            print(f"Training XGBoost model with {len(X)} samples...")
            self.model = xgb.XGBRegressor(
                n_estimators=100,
                max_depth=5,
                learning_rate=0.1,
                random_state=42
            )
            self.model.fit(X, y)
            
            self.is_trained = True
            
            # Save model
            self.save_model()
            
            print("✅ Model trained successfully!")
            return True
            
        except Exception as e:
            print(f"❌ Error training model: {e}")
            return False
    
    def save_model(self):
        """Save trained model to disk"""
        if self.model is None:
            return
        
        try:
            os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
            with open(self.model_path, 'wb') as f:
                pickle.dump({
                    'model': self.model,
                    'version': self.model_version,
                    'trained_at': datetime.now().isoformat()
                }, f)
            print(f"✅ Model saved to {self.model_path}")
        except Exception as e:
            print(f"❌ Error saving model: {e}")
    
    def load_model(self):
        """Load trained model from disk"""
        try:
            with open(self.model_path, 'rb') as f:
                data = pickle.load(f)
                self.model = data['model']
                self.model_version = data.get('version', '1.0.0')
                self.is_trained = True
            print(f"✅ Model loaded from {self.model_path}")
            return True
        except Exception as e:
            print(f"⚠️ Could not load model: {e}")
            return False
    
    def get_historical_average(
        self,
        db: Session,
        grid_id: str,
        hour: int,
        day_of_week: int,
        lookback_days: int = 30
    ) -> float:
        """
        Get historical average for specific time period
        """
        cutoff_date = datetime.utcnow() - timedelta(days=lookback_days)
        
        avg_result = db.query(func.avg(HistoricalFootfall.total_count))\
            .filter(
                HistoricalFootfall.grid_id == grid_id,
                HistoricalFootfall.hour_of_day == hour,
                HistoricalFootfall.day_of_week == day_of_week,
                HistoricalFootfall.timestamp >= cutoff_date
            )\
            .scalar()
        
        return float(avg_result) if avg_result else 0.0


# Global prediction service instance
prediction_service = PredictionService()


def get_prediction(
    current_count: int,
    temperature: float,
    weather_status: str,
    grid_id: str = "MAIN_ZONE_01",
    hours_ahead: int = 2,
    **kwargs
) -> Dict:
    """
    Convenience function to get crowd prediction
    """
    db = SessionLocal()
    try:
        # Get historical average
        now = datetime.now()
        target_time = now + timedelta(hours=hours_ahead)
        
        historical_avg = prediction_service.get_historical_average(
            db=db,
            grid_id=grid_id,
            hour=target_time.hour,
            day_of_week=target_time.weekday(),
            lookback_days=30
        )
        
        # Make prediction
        prediction = prediction_service.predict(
            current_count=current_count,
            temperature=temperature,
            weather_status=weather_status,
            historical_avg=historical_avg,
            hours_ahead=hours_ahead,
            **kwargs
        )
        
        return prediction
    finally:
        db.close()


if __name__ == "__main__":
    # Test prediction service
    print("Testing Prediction Service...")
    prediction = get_prediction(
        current_count=25,
        temperature=22.5,
        weather_status="clear",
        hours_ahead=2
    )
    print(f"✅ Prediction: {prediction['predicted_count']} people")
    print(f"   Confidence: {prediction['confidence']*100:.1f}%")
    print(f"   Method: {prediction['method']}")
