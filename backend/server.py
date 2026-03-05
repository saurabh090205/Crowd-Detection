from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import cv2
import asyncio
import json
import time
from ultralytics import YOLO
import torch
import numpy as np
from datetime import datetime
from collections import defaultdict, deque
import pandas as pd
import os
from typing import Dict, Set
import base64
from sqlalchemy.orm import Session

# Import new modules
from database import (
    get_db, init_database, seed_default_location,
    HistoricalFootfall, LiveMetrics, LocationsGrid, SessionLocal
)
from weather_service import weather_service, get_current_weather
from prediction_service import prediction_service, get_prediction
from grid_system import GridSystem

app = FastAPI(title="CrowdVision AI Backend")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global state
class DetectionState:
    def __init__(self):
        self.model = None
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.stream_url = "../crowd.mp4"  # Default to demo video file
        self.csv_filename = "crowd_data.csv"
        self.is_running = False
        self.cap = None
        
        # Grid system
        self.grid_system = None
        self.show_grid = True
        self.show_heatmap = False
        
        # Tracking
        self.track_history = defaultdict(lambda: deque(maxlen=15))
        self.tracked_ids = set()
        self.active_tracks = {}
        self.disappeared_tracks = {}
        self.max_disappeared = 10  # Keep lost IDs for ~10 frames (about 2-3 seconds at 4 FPS)
        
        # Stats
        self.current_stats = {
            'visiblePeople': 0,
            'totalTracked': 0,
            'density': 0.0,
            'fps': 0.0,
            'densityLevel': 'LOW',
            'timestamp': '',
            'zoneStats': {}
        }
        
        # Weather and prediction
        self.current_weather = None
        self.last_prediction = None
        
        # WebSocket connections
        self.connections: Set[WebSocket] = set()
        
    def load_model(self):
        if self.model is None:
            print("Loading YOLO model...")
            try:
                # Try to load existing model
                model_path = "../yolov8s.pt"
                if os.path.exists(model_path):
                    self.model = YOLO(model_path)
                else:
                    # Download model if not found
                    print("Model not found. Downloading yolov8s.pt...")
                    self.model = YOLO("yolov8s.pt")  # Will auto-download
                
                self.model.to(self.device)
                print(f"Model loaded successfully on {self.device}")
            except Exception as e:
                print(f"Error loading model: {e}")
                print("Attempting to download fresh model...")
                try:
                    # Force download new model
                    self.model = YOLO("yolov8s.pt")
                    self.model.to(self.device)
                    print(f"Model downloaded and loaded on {self.device}")
                except Exception as e2:
                    print(f"Failed to load model: {e2}")
                    raise

state = DetectionState()

@app.on_event("startup")
async def startup_event():
    state.load_model()
    # Initialize database (optional - will continue without it)
    print("Initializing database...")
    try:
        if init_database():
            seed_default_location()
            print("✅ Database initialized")
    except Exception as e:
        print(f"⚠️ Database initialization failed: {e}")
        print("⚠️ Continuing without database (using CSV only)")
    # Initialize grid system
    state.grid_system = GridSystem(frame_width=1280, frame_height=720, grid_rows=3, grid_cols=3)
    print("✅ Grid system initialized")

@app.get("/")
async def root():
    return {
        "service": "CrowdVision AI Backend",
        "status": "running",
        "device": state.device,
        "model_loaded": state.model is not None
    }

@app.get("/api/status")
async def get_status():
    return {
        "isRunning": state.is_running,
        "device": state.device,
        "streamUrl": state.stream_url,
        "stats": state.current_stats
    }

@app.post("/api/start")
async def start_detection(config: dict = None):
    print(f"[DEBUG] Start detection called. Config: {config}")
    if state.is_running:
        return {"success": False, "message": "Detection already running"}
    
    if config and "streamUrl" in config:
        state.stream_url = config["streamUrl"]
        print(f"[DEBUG] Stream URL set to: {state.stream_url}")
    
    state.is_running = True
    print(f"[DEBUG] Creating detection task...")
    asyncio.create_task(detection_loop())
    
    return {
        "success": True,
        "message": "Detection started",
        "streamUrl": state.stream_url
    }

@app.post("/api/stop")
async def stop_detection():
    state.is_running = False
    if state.cap:
        state.cap.release()
        state.cap = None
    
    return {"success": True, "message": "Detection stopped"}

@app.get("/api/stats")
async def get_stats():
    return state.current_stats

@app.get("/api/analytics")
async def get_analytics():
    try:
        if not os.path.exists(state.csv_filename):
            return {"error": "No data available"}
        
        df = pd.read_csv(state.csv_filename)
        if df.empty:
            return {"error": "No data available"}
        
        # Calculate analytics
        analytics = {
            "totalRecords": len(df),
            "timeRange": {
                "start": df['timestamp'].iloc[0],
                "end": df['timestamp'].iloc[-1]
            },
            "peopleCount": {
                "average": float(df['count'].mean()),
                "max": int(df['count'].max()),
                "min": int(df['count'].min()),
                "std": float(df['count'].std())
            },
            "density": {
                "average": float(df['density'].mean()),
                "max": float(df['density'].max()),
                "min": float(df['density'].min()),
                "std": float(df['density'].std())
            },
            "fps": {
                "average": float(df['fps'].mean()),
                "max": float(df['fps'].max()),
                "min": float(df['fps'].min())
            },
            "peaks": {
                "countPeak": {
                    "value": int(df.loc[df['count'].idxmax(), 'count']),
                    "timestamp": df.loc[df['count'].idxmax(), 'timestamp']
                },
                "densityPeak": {
                    "value": float(df.loc[df['density'].idxmax(), 'density']),
                    "timestamp": df.loc[df['density'].idxmax(), 'timestamp']
                }
            }
        }
        
        return analytics
    except Exception as e:
        return {"error": str(e)}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    state.connections.add(websocket)
    
    try:
        # Send initial state
        await websocket.send_json({
            "type": "status",
            "data": {
                "isRunning": state.is_running,
                "stats": state.current_stats
            }
        })
        
        # Keep connection alive and listen for messages
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
            
    except WebSocketDisconnect:
        state.connections.remove(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        if websocket in state.connections:
            state.connections.remove(websocket)

async def broadcast_stats(stats: dict, frame: np.ndarray = None):
    """Broadcast stats and video frame to all connected WebSocket clients"""
    disconnected = set()
    
    # Encode frame to base64 if provided
    frame_data = None
    if frame is not None:
        try:
            # Higher resolution for clearer video
            frame_resized = cv2.resize(frame, (1280, 720))  # HD quality
            # Higher quality JPEG encoding for clearer image
            _, buffer = cv2.imencode('.jpg', frame_resized, [cv2.IMWRITE_JPEG_QUALITY, 85])  # Much higher quality
            frame_data = base64.b64encode(buffer).decode('utf-8')
        except Exception as e:
            print(f"[ERROR] Error encoding frame: {e}")
    
    for connection in state.connections:
        try:
            message = {
                "type": "stats",
                "data": stats
            }
            if frame_data:
                message["frame"] = frame_data
            
            await connection.send_json(message)
        except Exception as e:
            print(f"[ERROR] Failed to send to connection: {e}")
            disconnected.add(connection)
    
    # Remove disconnected clients
    state.connections -= disconnected

async def broadcast_log(message: str, log_type: str = "info"):
    """Broadcast log message to all connected clients"""
    disconnected = set()
    timestamp = datetime.now().strftime("%H:%M:%S")
    
    for connection in state.connections:
        try:
            await connection.send_json({
                "type": "log",
                "data": {
                    "time": timestamp,
                    "type": log_type,
                    "message": message
                }
            })
        except:
            disconnected.add(connection)
    
    state.connections -= disconnected

def get_color_for_id(track_id):
    np.random.seed(track_id)
    color = tuple(np.random.randint(100, 255, 3).tolist())
    return color

def draw_track_trail(frame, track_id, color):
    points = list(state.track_history[track_id])
    if len(points) > 1:
        # Only draw last 8 points for cleaner trails
        points = points[-8:]
        for i in range(1, len(points)):
            thickness = int(np.sqrt(float(i + 1)) * 1.0)  # Thinner trails
            cv2.line(frame, points[i - 1], points[i], color, thickness)

def update_disappeared_tracks(current_frame_ids):
    for track_id in list(state.active_tracks.keys()):
        if track_id not in current_frame_ids:
            if track_id not in state.disappeared_tracks:
                state.disappeared_tracks[track_id] = (state.active_tracks[track_id], 0)
            else:
                bbox, frames = state.disappeared_tracks[track_id]
                state.disappeared_tracks[track_id] = (bbox, frames + 1)
            del state.active_tracks[track_id]
    
    to_remove = []
    for track_id, (bbox, frames_gone) in state.disappeared_tracks.items():
        if frames_gone >= state.max_disappeared:
            to_remove.append(track_id)
    
    for track_id in to_remove:
        del state.disappeared_tracks[track_id]

def get_density_level(density):
    if density < 1.0:
        return "LOW"
    elif density < 3.0:
        return "MEDIUM"
    else:
        return "HIGH"

def save_data_point(count, total_tracked, density, fps):
    try:
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        new_data = pd.DataFrame({
            'timestamp': [timestamp],
            'count': [count],
            'total_tracked': [total_tracked],
            'density': [density],
            'fps': [fps]
        })
        
        if os.path.exists(state.csv_filename):
            new_data.to_csv(state.csv_filename, mode='a', header=False, index=False)
        else:
            new_data.to_csv(state.csv_filename, mode='w', header=True, index=False)
    except Exception as e:
        print(f"Error saving data: {e}")


async def save_to_database(count, total_tracked, density, fps, zone_counts):
    """Save data to MySQL database"""
    try:
        db = SessionLocal()
    except Exception as e:
        # Database not available, skip silently
        return
    
    try:
        now = datetime.now()
        
        # Get weather data
        weather = state.current_weather or {}
        
        # Save to HistoricalFootfall
        historical_record = HistoricalFootfall(
            timestamp=now,
            grid_id="MAIN_ZONE_01",
            total_count=count,
            unique_tracked=total_tracked,
            density=density,
            density_level=get_density_level(density),
            fps=fps,
            temperature=weather.get('temperature'),
            weather_status=weather.get('weather_main'),
            humidity=weather.get('humidity'),
            wind_speed=weather.get('wind_speed'),
            special_event_flag=False,
            is_holiday=False,
            is_weekend=now.weekday() >= 5,
            hour_of_day=now.hour,
            day_of_week=now.weekday(),
            day_of_month=now.day,
            month=now.month
        )
        db.add(historical_record)
        
        # Save to LiveMetrics
        live_record = LiveMetrics(
            grid_id="MAIN_ZONE_01",
            timestamp=now,
            current_count=count,
            unique_tracked=total_tracked,
            density=density,
            density_level=get_density_level(density),
            fps=fps,
            detections_json=json.dumps(zone_counts) if zone_counts else None,
            is_archived=False
        )
        db.add(live_record)
        
        db.commit()
    except Exception as e:
        # Silently fail if database is not available
        db.rollback()
    finally:
        db.close()

async def detection_loop():
    """Main detection loop"""
    print(f"[DEBUG] Detection loop started. Stream URL: {state.stream_url}")
    try:
        await broadcast_log("Attempting to connect to camera stream...", "info")
        print(f"[DEBUG] Attempting to open VideoCapture with: {state.stream_url}")
        
        # Convert string "0" to integer 0 for webcam
        stream_source = state.stream_url
        if isinstance(stream_source, str) and stream_source.isdigit():
            stream_source = int(stream_source)
            print(f"[DEBUG] Converted string to int: {stream_source}")
        
        state.cap = cv2.VideoCapture(stream_source)
        print(f"[DEBUG] VideoCapture created. isOpened: {state.cap.isOpened()}")
        
        IMAGE_WIDTH = 1280  # Full HD width
        IMAGE_HEIGHT = 720  # Full HD height
        state.cap.set(cv2.CAP_PROP_FRAME_WIDTH, IMAGE_WIDTH)
        state.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, IMAGE_HEIGHT)
        state.cap.set(cv2.CAP_PROP_FPS, 30)  # Set FPS
        state.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)  # Reduce buffer for lower latency
        
        if not state.cap.isOpened():
            error_msg = f"Could not open video stream: {state.stream_url}"
            print(f"[ERROR] {error_msg}")
            await broadcast_log(error_msg, "error")
            state.is_running = False
            return
        
        print("[DEBUG] Camera opened successfully!")
        await broadcast_log("Camera connected successfully!", "success")
        await broadcast_log("Detection system initialized", "success")
        
        prev_time = 0
        frame_count = 0
        last_detections = []
        last_annotated_frame = None
        
        while state.is_running:
            ret, frame = state.cap.read()
            if not ret:
                await broadcast_log("Failed to read frame from camera", "warning")
                await asyncio.sleep(0.5)
                continue
            
            frame = cv2.resize(frame, (IMAGE_WIDTH, IMAGE_HEIGHT))
            
            # Process every frame for smoother tracking
            # Run YOLO tracking
            results = state.model.track(
                frame,
                conf=0.5,
                imgsz=960,  # Higher resolution for better detection
                persist=True,
                tracker="botsort.yaml",
                verbose=False
            )
            
            if True:  # Always process (removed frame skip)
                
                count = 0
                current_frame_ids = set()
                detections = []
                
                for r in results:
                    boxes = r.boxes
                    if boxes is not None and boxes.id is not None:
                        for box, track_id in zip(boxes, boxes.id):
                            cls_id = int(box.cls[0])
                            cls_name = state.model.names[cls_id]
                            
                            if cls_name == "person":
                                track_id = int(track_id)
                                current_frame_ids.add(track_id)
                                state.tracked_ids.add(track_id)
                                
                                x1, y1, x2, y2 = map(int, box.xyxy[0])
                                
                                # Track history
                                center_x = (x1 + x2) // 2
                                center_y = (y1 + y2) // 2
                                state.track_history[track_id].append((center_x, center_y))
                                state.active_tracks[track_id] = (x1, y1, x2, y2)
                                
                                if track_id in state.disappeared_tracks:
                                    del state.disappeared_tracks[track_id]
                                
                                count += 1
                                
                                # Blur head for privacy (from v11.py)
                                head_y2 = y1 + int((y2 - y1) * 0.25)
                                if head_y2 > y1 and x2 > x1:
                                    head_roi = frame[y1:head_y2, x1:x2]
                                    if head_roi.size > 0:
                                        head_roi = cv2.GaussianBlur(head_roi, (35, 35), 30)
                                        frame[y1:head_y2, x1:x2] = head_roi
                                
                                detections.append({
                                    "id": track_id,
                                    "bbox": [x1, y1, x2, y2],
                                    "center": [center_x, center_y]
                                })
                                
                                # Log new detection (less frequently)
                                if frame_count % 90 == 0:  # Log every 90 frames
                                    await broadcast_log(
                                        f"Person detected ID:{track_id} at position ({center_x}, {center_y})",
                                        "success"
                                    )
                
                update_disappeared_tracks(current_frame_ids)
                last_detections = detections
            
            # Draw bounding boxes and tracking info on frame
            annotated_frame = frame.copy()
            
            # Draw grid overlay if enabled
            if state.show_grid and state.grid_system:
                annotated_frame = state.grid_system.draw_grid(annotated_frame, show_labels=True, alpha=0.2)
            
            # Count detections per zone
            zone_counts = {}
            if state.grid_system:
                zone_counts = state.grid_system.count_detections_per_zone(detections)
            
            # Draw active tracks
            for detection in detections:
                track_id = detection['id']
                x1, y1, x2, y2 = detection['bbox']
                
                # Get color for this ID
                color = get_color_for_id(track_id)
                
                # Draw bounding box
                cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), color, 2)
                
                # Draw ID label with background
                label = f"ID:{track_id}"
                label_size, _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
                cv2.rectangle(annotated_frame, (x1, y1 - label_size[1] - 10), 
                            (x1 + label_size[0] + 10, y1), color, -1)
                cv2.putText(annotated_frame, label, (x1 + 5, y1 - 5),
                           cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
                
                # Draw trail
                draw_track_trail(annotated_frame, track_id, color)
            
            # Draw ghosted tracks for disappeared people (from v11.py)
            for track_id, (bbox, frames_gone) in list(state.disappeared_tracks.items()):
                if frames_gone < 5:  # Only show for first 5 frames
                    x1, y1, x2, y2 = bbox
                    alpha = 1.0 - (frames_gone / 5.0)  # Fade faster
                    color = tuple(int(c * alpha * 0.5) for c in get_color_for_id(track_id))  # More transparent
                    cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), color, 1)
                    cv2.putText(annotated_frame, f"ID:{track_id} (lost)", (x1, y1 - 10),
                               cv2.FONT_HERSHEY_SIMPLEX, 0.4, color, 1)
            
            # Draw zone statistics if heatmap is enabled
            if state.show_heatmap and state.grid_system and zone_counts:
                annotated_frame = state.grid_system.draw_zone_stats(
                    annotated_frame, zone_counts, show_heatmap=True
                )
            
            # Calculate stats
            frame_area = frame.shape[0] * frame.shape[1]
            total_unique_persons = len(state.tracked_ids)
            density = count / (frame_area / 1e5)
            
            curr_time = time.time()
            fps = 1 / (curr_time - prev_time) if prev_time > 0 else 0
            prev_time = curr_time
            
            density_level = get_density_level(density)
            
            # Add overlay stats to frame (smaller text for performance)
            cv2.putText(annotated_frame, f"Visible: {count}", (20, 35),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
            cv2.putText(annotated_frame, f"Total: {total_unique_persons}", (20, 65),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 0, 255), 2)
            cv2.putText(annotated_frame, f"Density: {density:.2f}", (20, 95),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 165, 255), 2)
            cv2.putText(annotated_frame, f"FPS: {fps:.1f}", (20, 125),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
            
            # Timestamp (smaller)
            timestamp_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            cv2.putText(annotated_frame, timestamp_str, 
                       (annotated_frame.shape[1] - 250, 25),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
            
            # Update current stats
            state.current_stats = {
                'visiblePeople': count,
                'totalTracked': total_unique_persons,
                'density': round(density, 2),
                'fps': round(fps, 1),
                'densityLevel': density_level,
                'timestamp': timestamp_str,
                'detections': detections,
                'zoneStats': zone_counts
            }
            
            # Fetch weather data periodically (every 5 minutes)
            if frame_count % 300 == 0:
                try:
                    state.current_weather = get_current_weather()
                except Exception as e:
                    print(f"Error fetching weather: {e}")
            
            # Save to database (every 30 frames)
            if frame_count % 30 == 0:
                save_data_point(count, total_unique_persons, density, fps)
                # Also save to database
                try:
                    await save_to_database(count, total_unique_persons, density, fps, zone_counts)
                except Exception as e:
                    print(f"Error saving to database: {e}")
            
            # Broadcast to all connected clients with video frame
            await broadcast_stats(state.current_stats, annotated_frame)
            
            # Log density warnings (less frequently)
            if frame_count % 60 == 0:  # Every 60 frames
                if density_level == "HIGH":
                    await broadcast_log(f"⚠ HIGH density detected: {density:.2f}", "warning")
                elif density_level == "MEDIUM":
                    await broadcast_log(f"Density Level: MEDIUM - Monitoring closely", "warning")
            
            frame_count += 1
            await asyncio.sleep(0.001)  # Minimal sleep for smoother streaming
            
    except Exception as e:
        await broadcast_log(f"Detection error: {str(e)}", "error")
        state.is_running = False
    finally:
        if state.cap:
            state.cap.release()
            state.cap = None

@app.get("/api/video/frame")
async def get_current_frame():
    """Get current frame as base64 encoded image"""
    if state.cap and state.is_running:
        ret, frame = state.cap.read()
        if ret:
            _, buffer = cv2.imencode('.jpg', frame)
            frame_base64 = base64.b64encode(buffer).decode('utf-8')
            return {"frame": frame_base64}
    return {"frame": None}

@app.get("/api/history")
async def get_history(limit: int = 100):
    """Get historical data from CSV"""
    try:
        if not os.path.exists(state.csv_filename):
            return {"data": []}
        
        df = pd.read_csv(state.csv_filename)
        if df.empty:
            return {"data": []}
        
        # Get last N records
        df = df.tail(limit)
        
        # Convert to list of dicts
        data = df.to_dict('records')
        return {"data": data}
    except Exception as e:
        return {"error": str(e)}

@app.post("/api/config")
async def update_config(config: dict):
    """Update configuration"""
    print(f"[DEBUG] Received config update: {config}")
    if "streamUrl" in config:
        state.stream_url = config["streamUrl"]
        print(f"[DEBUG] Stream URL updated to: {state.stream_url}")
    
    return {
        "success": True,
        "config": {
            "streamUrl": state.stream_url,
            "device": state.device
        }
    }

@app.delete("/api/data")
async def clear_data():
    """Clear all collected data"""
    try:
        if os.path.exists(state.csv_filename):
            os.remove(state.csv_filename)
        
        state.tracked_ids.clear()
        state.track_history.clear()
        state.active_tracks.clear()
        state.disappeared_tracks.clear()
        
        return {"success": True, "message": "Data cleared"}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.get("/api/export")
async def export_data():
    """Export CSV data"""
    try:
        if not os.path.exists(state.csv_filename):
            return {"error": "No data available"}
        
        df = pd.read_csv(state.csv_filename)
        csv_data = df.to_csv(index=False)
        
        return {
            "success": True,
            "filename": f"crowd_data_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv",
            "data": csv_data
        }
    except Exception as e:
        return {"error": str(e)}


# ==================== NEW ENDPOINTS: PHASE 1 & 2 ====================

@app.get("/api/weather")
async def get_weather(city: str = None, lat: float = 0.0, lon: float = 0.0):
    """Get current weather data"""
    try:
        weather = get_current_weather(lat=lat, lon=lon, city=city)
        state.current_weather = weather
        return {
            "success": True,
            "weather": weather
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/api/prediction")
async def get_crowd_prediction(hours_ahead: int = 2):
    """Get crowd prediction for future hours"""
    try:
        if not state.current_weather:
            state.current_weather = get_current_weather()
        
        prediction = get_prediction(
            current_count=state.current_stats['visiblePeople'],
            temperature=state.current_weather['temperature'],
            weather_status=state.current_weather['weather_main'],
            hours_ahead=hours_ahead,
            humidity=state.current_weather['humidity'],
            wind_speed=state.current_weather['wind_speed']
        )
        
        state.last_prediction = prediction
        
        return {
            "success": True,
            "prediction": prediction
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/api/zones")
async def get_zones():
    """Get all grid zones information"""
    if not state.grid_system:
        return {"error": "Grid system not initialized"}
    
    zones_data = []
    for zone in state.grid_system.zones:
        zones_data.append({
            "zone_id": zone.zone_id,
            "name": zone.name,
            "x_start": zone.x_start,
            "y_start": zone.y_start,
            "x_end": zone.x_end,
            "y_end": zone.y_end,
            "max_capacity": zone.max_capacity,
            "color": zone.color
        })
    
    return {
        "success": True,
        "zones": zones_data,
        "grid_rows": state.grid_system.grid_rows,
        "grid_cols": state.grid_system.grid_cols
    }


@app.get("/api/zones/stats")
async def get_zone_stats():
    """Get current statistics for all zones"""
    return {
        "success": True,
        "zone_stats": state.current_stats.get('zoneStats', {})
    }


@app.post("/api/zones/{zone_id}/capacity")
async def update_zone_capacity(zone_id: str, capacity: int):
    """Update maximum capacity for a zone"""
    if not state.grid_system:
        return {"error": "Grid system not initialized"}
    
    state.grid_system.update_zone_capacity(zone_id, capacity)
    return {
        "success": True,
        "message": f"Capacity updated for {zone_id}"
    }


@app.post("/api/grid/toggle")
async def toggle_grid(show_grid: bool = None, show_heatmap: bool = None):
    """Toggle grid and heatmap display"""
    if show_grid is not None:
        state.show_grid = show_grid
    if show_heatmap is not None:
        state.show_heatmap = show_heatmap
    
    return {
        "success": True,
        "show_grid": state.show_grid,
        "show_heatmap": state.show_heatmap
    }


@app.post("/api/train")
async def train_prediction_model(db: Session = Depends(get_db)):
    """Train the prediction model on historical data"""
    try:
        success = prediction_service.train_model(db, min_samples=50)
        return {
            "success": success,
            "message": "Model trained successfully" if success else "Not enough data for training"
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/api/database/stats")
async def get_database_stats(db: Session = Depends(get_db)):
    """Get database statistics"""
    try:
        historical_count = db.query(HistoricalFootfall).count()
        live_count = db.query(LiveMetrics).count()
        locations_count = db.query(LocationsGrid).count()
        
        return {
            "success": True,
            "stats": {
                "historical_records": historical_count,
                "live_metrics": live_count,
                "locations": locations_count
            }
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    import uvicorn
    print("Starting CrowdVision AI Backend Server...")
    print(f"Device: {state.device}")
    uvicorn.run(app, host="0.0.0.0", port=8000)
