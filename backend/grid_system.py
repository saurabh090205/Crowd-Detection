"""
Grid System - Overlay and Zone Management
Phase 2: Grid-based Detection
"""
import cv2
import numpy as np
from typing import List, Dict, Tuple
from dataclasses import dataclass


@dataclass
class GridZone:
    """Represents a single grid zone"""
    zone_id: str
    x_start: int
    y_start: int
    x_end: int
    y_end: int
    name: str
    max_capacity: int
    color: Tuple[int, int, int] = (0, 255, 0)


class GridSystem:
    """
    Manages grid overlay and zone-based counting
    """
    
    def __init__(self, frame_width: int, frame_height: int, grid_rows: int = 3, grid_cols: int = 3):
        self.frame_width = frame_width
        self.frame_height = frame_height
        self.grid_rows = grid_rows
        self.grid_cols = grid_cols
        self.zones: List[GridZone] = []
        
        # Generate grid zones
        self._generate_grid_zones()
    
    def _generate_grid_zones(self):
        """Generate grid zones based on rows and columns"""
        zone_width = self.frame_width // self.grid_cols
        zone_height = self.frame_height // self.grid_rows
        
        zone_id = 0
        for row in range(self.grid_rows):
            for col in range(self.grid_cols):
                x_start = col * zone_width
                y_start = row * zone_height
                x_end = x_start + zone_width
                y_end = y_start + zone_height
                
                # Generate color for zone
                color = self._generate_zone_color(zone_id)
                
                zone = GridZone(
                    zone_id=f"ZONE_{row}_{col}",
                    x_start=x_start,
                    y_start=y_start,
                    x_end=x_end,
                    y_end=y_end,
                    name=f"Zone {chr(65+row)}{col+1}",  # A1, A2, B1, etc.
                    max_capacity=20,  # Default capacity
                    color=color
                )
                
                self.zones.append(zone)
                zone_id += 1
    
    def _generate_zone_color(self, zone_id: int) -> Tuple[int, int, int]:
        """Generate a unique color for each zone"""
        np.random.seed(zone_id * 42)
        return tuple(np.random.randint(100, 255, 3).tolist())
    
    def draw_grid(self, frame: np.ndarray, show_labels: bool = True, alpha: float = 0.3) -> np.ndarray:
        """
        Draw grid overlay on frame
        
        Args:
            frame: Input frame
            show_labels: Whether to show zone labels
            alpha: Transparency of grid lines (0-1)
        
        Returns:
            Frame with grid overlay
        """
        overlay = frame.copy()
        
        # Draw grid lines
        for zone in self.zones:
            # Draw rectangle
            cv2.rectangle(
                overlay,
                (zone.x_start, zone.y_start),
                (zone.x_end, zone.y_end),
                zone.color,
                2
            )
            
            # Draw zone label
            if show_labels:
                label_pos = (zone.x_start + 10, zone.y_start + 30)
                cv2.putText(
                    overlay,
                    zone.name,
                    label_pos,
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    zone.color,
                    2
                )
        
        # Blend overlay with original frame
        result = cv2.addWeighted(overlay, alpha, frame, 1 - alpha, 0)
        return result
    
    def get_zone_for_point(self, x: int, y: int) -> GridZone:
        """
        Get the zone that contains a given point
        
        Args:
            x: X coordinate
            y: Y coordinate
        
        Returns:
            GridZone object or None
        """
        for zone in self.zones:
            if (zone.x_start <= x < zone.x_end and 
                zone.y_start <= y < zone.y_end):
                return zone
        return None
    
    def count_detections_per_zone(self, detections: List[Dict]) -> Dict[str, Dict]:
        """
        Count detections in each zone
        
        Args:
            detections: List of detection dictionaries with 'center' key
        
        Returns:
            Dictionary mapping zone_id to count and details
        """
        zone_counts = {zone.zone_id: {
            'count': 0,
            'zone_name': zone.name,
            'detections': [],
            'density': 0.0,
            'max_capacity': zone.max_capacity,
            'occupancy_rate': 0.0
        } for zone in self.zones}
        
        # Count detections per zone
        for detection in detections:
            center_x, center_y = detection['center']
            zone = self.get_zone_for_point(center_x, center_y)
            
            if zone:
                zone_counts[zone.zone_id]['count'] += 1
                zone_counts[zone.zone_id]['detections'].append(detection)
        
        # Calculate density and occupancy
        for zone in self.zones:
            count = zone_counts[zone.zone_id]['count']
            zone_area = (zone.x_end - zone.x_start) * (zone.y_end - zone.y_start)
            
            # Density: people per 10,000 pixels
            zone_counts[zone.zone_id]['density'] = count / (zone_area / 10000)
            
            # Occupancy rate
            zone_counts[zone.zone_id]['occupancy_rate'] = (count / zone.max_capacity) * 100
        
        return zone_counts
    
    def draw_zone_stats(
        self,
        frame: np.ndarray,
        zone_counts: Dict[str, Dict],
        show_heatmap: bool = False
    ) -> np.ndarray:
        """
        Draw zone statistics on frame
        
        Args:
            frame: Input frame
            zone_counts: Zone count dictionary from count_detections_per_zone
            show_heatmap: Whether to show heatmap overlay
        
        Returns:
            Frame with zone statistics
        """
        result = frame.copy()
        
        for zone in self.zones:
            zone_data = zone_counts[zone.zone_id]
            count = zone_data['count']
            occupancy = zone_data['occupancy_rate']
            
            # Determine color based on occupancy
            if occupancy > 80:
                status_color = (0, 0, 255)  # Red - High
            elif occupancy > 50:
                status_color = (0, 165, 255)  # Orange - Medium
            else:
                status_color = (0, 255, 0)  # Green - Low
            
            # Draw heatmap overlay
            if show_heatmap and count > 0:
                overlay = result.copy()
                alpha = min(0.5, occupancy / 100)
                cv2.rectangle(
                    overlay,
                    (zone.x_start, zone.y_start),
                    (zone.x_end, zone.y_end),
                    status_color,
                    -1  # Filled
                )
                result = cv2.addWeighted(overlay, alpha, result, 1 - alpha, 0)
            
            # Draw count badge
            badge_x = zone.x_start + (zone.x_end - zone.x_start) // 2 - 30
            badge_y = zone.y_start + (zone.y_end - zone.y_start) // 2
            
            # Badge background
            cv2.rectangle(
                result,
                (badge_x - 5, badge_y - 25),
                (badge_x + 65, badge_y + 5),
                (0, 0, 0),
                -1
            )
            cv2.rectangle(
                result,
                (badge_x - 5, badge_y - 25),
                (badge_x + 65, badge_y + 5),
                status_color,
                2
            )
            
            # Count text
            cv2.putText(
                result,
                f"{count}/{zone.max_capacity}",
                (badge_x, badge_y - 5),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (255, 255, 255),
                2
            )
        
        return result
    
    def get_zone_by_id(self, zone_id: str) -> GridZone:
        """Get zone by ID"""
        for zone in self.zones:
            if zone.zone_id == zone_id:
                return zone
        return None
    
    def update_zone_capacity(self, zone_id: str, new_capacity: int):
        """Update maximum capacity for a zone"""
        zone = self.get_zone_by_id(zone_id)
        if zone:
            zone.max_capacity = new_capacity


# Example usage
if __name__ == "__main__":
    # Create grid system
    grid = GridSystem(frame_width=1280, frame_height=720, grid_rows=3, grid_cols=3)
    
    print(f"Created grid with {len(grid.zones)} zones:")
    for zone in grid.zones:
        print(f"  {zone.name} ({zone.zone_id}): "
              f"[{zone.x_start},{zone.y_start}] to [{zone.x_end},{zone.y_end}]")
    
    # Test detection counting
    test_detections = [
        {'id': 1, 'center': [200, 200]},
        {'id': 2, 'center': [600, 300]},
        {'id': 3, 'center': [1000, 500]},
    ]
    
    zone_counts = grid.count_detections_per_zone(test_detections)
    print("\nZone counts:")
    for zone_id, data in zone_counts.items():
        if data['count'] > 0:
            print(f"  {data['zone_name']}: {data['count']} people "
                  f"(Occupancy: {data['occupancy_rate']:.1f}%)")
