"""
PlateGate Professional Stream Processor
Real-time camera stream processing with professional LPR architecture

Features:
- Fixed FPS processing (not every frame)
- OpenVINO detection with bounding box visualization
- Stability check before OCR
- Multi-frame voting for confirmation
- Separate detection states (yellow/green)
- Cooldown for duplicate prevention
"""

import cv2
import numpy as np
import threading
import queue
import time
import logging
import base64
from typing import Dict, List, Optional, Callable
from dataclasses import dataclass
from enum import Enum

logger = logging.getLogger(__name__)


class DetectionState(Enum):
    NONE = "none"
    DETECTING = "detecting"  # Yellow - plate detected
    STABLE = "stable"        # Yellow - stable detection
    CONFIRMED = "confirmed"  # Green - OCR confirmed


@dataclass
class PlateDetection:
    camera_id: str
    plate_number: str
    confidence: float
    bbox: List[int]
    timestamp: float
    image_path: Optional[str] = None
    state: DetectionState = DetectionState.CONFIRMED


class CameraStream:
    """
    Professional camera stream processor
    
    Architecture:
    - Captures frames at camera FPS
    - Processes for detection at fixed interval (e.g., every 3rd frame)
    - Draws detection boxes on display frame
    - Routes stable detections to OCR
    """
    
    def __init__(
        self,
        camera_id: str,
        source: str,  # RTSP URL or webcam index
        username: str = None,
        password: str = None,
        detection_callback: Callable[[PlateDetection], None] = None,
        process_fps: int = 10,  # Process N frames per second
        roi: List[int] = None
    ):
        self.camera_id = camera_id
        self.source = self._build_source_url(source, username, password)
        self.detection_callback = detection_callback
        self.process_fps = process_fps
        self.roi = roi  # [x1, y1, x2, y2]
        
        # Threading
        self.cap = None
        self.thread = None
        self.running = False
        self.connected = False
        self.error_count = 0
        
        # Frame data
        self.frame = None
        self.display_frame = None  # Frame with detection boxes
        self.frame_lock = threading.Lock()
        self.frame_count = 0
        self.actual_fps = 0
        self.last_fps_time = time.time()
        self.fps_frame_count = 0
        
        # Detection state for dashboard
        self.current_detections = []  # Raw detections (yellow)
        self.stable_detections = []   # Stable (yellow solid)
        self.confirmed_plate = None   # Confirmed (green)
        self.confirmed_bbox = None
        self.confirmed_time = 0
        self.detection_state = DetectionState.NONE
        
        # Stats
        self.stats = {
            'frames_processed': 0,
            'detections': 0,
            'confirmations': 0,
            'ocr_calls': 0,
            'last_error': None
        }
    
    def _build_source_url(self, url: str, username: str, password: str) -> any:
        """Build source URL with credentials or return webcam index"""
        if url is None:
            return 0
        
        try:
            webcam_id = int(url)
            return webcam_id
        except (ValueError, TypeError):
            pass
        
        if username and password and '://' in url:
            protocol, rest = url.split('://', 1)
            return f"{protocol}://{username}:{password}@{rest}"
        
        return url
    
    def start(self):
        """Start stream processing"""
        if self.running:
            return
        
        self.running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()
        logger.info(f"[{self.camera_id}] Stream started")
    
    def stop(self):
        """Stop stream processing"""
        self.running = False
        if self.thread:
            self.thread.join(timeout=3)
        if self.cap:
            self.cap.release()
        logger.info(f"[{self.camera_id}] Stream stopped")
    
    def _capture_loop(self):
        """Main capture and processing loop"""
        from plate_engine import get_lpr_engine
        engine = get_lpr_engine()
        
        reconnect_delay = 1
        max_reconnect_delay = 30
        process_interval = 1.0 / self.process_fps  # Time between processing
        last_process_time = 0
        
        logger.info(f"[{self.camera_id}] Starting capture loop - source: {self.source}")
        
        while self.running:
            try:
                # Open capture
                logger.info(f"[{self.camera_id}] Opening camera...")
                self.cap = cv2.VideoCapture(self.source)
                
                # Configure
                if isinstance(self.source, int):
                    self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
                    self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
                    self.cap.set(cv2.CAP_PROP_FPS, 30)
                
                self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                
                if not self.cap.isOpened():
                    logger.error(f"[{self.camera_id}] Failed to open camera")
                    self.connected = False
                    self.stats['last_error'] = 'Camera connection failed'
                    time.sleep(reconnect_delay)
                    reconnect_delay = min(reconnect_delay * 2, max_reconnect_delay)
                    continue
                
                # Connected
                self.connected = True
                self.error_count = 0
                reconnect_delay = 1
                logger.info(f"[{self.camera_id}] Camera connected successfully!")
                
                # Capture loop
                while self.running and self.connected:
                    ret, frame = self.cap.read()
                    
                    if not ret:
                        logger.warning(f"[{self.camera_id}] Frame read failed")
                        self.error_count += 1
                        if self.error_count > 10:
                            self.connected = False
                            break
                        continue
                    
                    self.error_count = 0
                    self.frame_count += 1
                    current_time = time.time()
                    
                    # Calculate FPS
                    self.fps_frame_count += 1
                    if current_time - self.last_fps_time >= 1.0:
                        self.actual_fps = self.fps_frame_count
                        self.fps_frame_count = 0
                        self.last_fps_time = current_time
                    
                    # Create display frame
                    display_frame = frame.copy()
                    
                    # Apply ROI crop for processing if set
                    process_frame = frame
                    roi_offset = (0, 0)
                    if self.roi:
                        rx1, ry1, rx2, ry2 = self.roi
                        h, w = frame.shape[:2]
                        rx1, ry1 = max(0, rx1), max(0, ry1)
                        rx2, ry2 = min(w, rx2), min(h, ry2)
                        if rx2 > rx1 and ry2 > ry1:
                            process_frame = frame[ry1:ry2, rx1:rx2]
                            roi_offset = (rx1, ry1)
                            # Draw ROI on display frame
                            cv2.rectangle(display_frame, (rx1, ry1), (rx2, ry2), (0, 255, 255), 2)
                            cv2.putText(display_frame, "ROI", (rx1+5, ry1+20), 
                                       cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 1)
                    
                    # Process at fixed interval
                    if current_time - last_process_time >= process_interval:
                        last_process_time = current_time
                        self.stats['frames_processed'] += 1
                        
                        # Run LPR engine
                        result = engine.process_frame(process_frame)
                        
                        # Adjust bboxes for ROI offset
                        for det in result['detections']:
                            det['bbox'] = [
                                det['bbox'][0] + roi_offset[0],
                                det['bbox'][1] + roi_offset[1],
                                det['bbox'][2] + roi_offset[0],
                                det['bbox'][3] + roi_offset[1]
                            ]
                        
                        for conf in result['confirmed']:
                            conf['bbox'] = [
                                conf['bbox'][0] + roi_offset[0],
                                conf['bbox'][1] + roi_offset[1],
                                conf['bbox'][2] + roi_offset[0],
                                conf['bbox'][3] + roi_offset[1]
                            ]
                        
                        # Update state
                        self.current_detections = result['detections']
                        self.stats['detections'] += len(result['detections'])
                        
                        # Update detection state
                        if result['confirmed']:
                            self.detection_state = DetectionState.CONFIRMED
                        elif any(d.get('stable') for d in result['detections']):
                            self.detection_state = DetectionState.STABLE
                        elif result['detections']:
                            self.detection_state = DetectionState.DETECTING
                        else:
                            self.detection_state = DetectionState.NONE
                        
                        # Handle confirmed plates
                        for conf in result['confirmed']:
                            self.confirmed_plate = conf['plate']
                            self.confirmed_bbox = conf['bbox']
                            self.confirmed_time = current_time
                            self.stats['confirmations'] += 1
                            
                            # Trigger callback
                            if self.detection_callback:
                                detection = PlateDetection(
                                    camera_id=self.camera_id,
                                    plate_number=conf['plate'],
                                    confidence=conf['confidence'],
                                    bbox=conf['bbox'],
                                    timestamp=current_time,
                                    state=DetectionState.CONFIRMED
                                )
                                self.detection_callback(detection)
                    
                    # Draw detection boxes on display frame
                    display_frame = self._draw_detections(display_frame, current_time)
                    
                    # Store frames
                    with self.frame_lock:
                        self.frame = frame
                        self.display_frame = display_frame
                
            except Exception as e:
                logger.error(f"[{self.camera_id}] Stream error: {e}")
                self.stats['last_error'] = str(e)
                self.connected = False
                time.sleep(reconnect_delay)
                reconnect_delay = min(reconnect_delay * 2, max_reconnect_delay)
            
            finally:
                if self.cap:
                    self.cap.release()
    
    def _draw_detections(self, frame: np.ndarray, current_time: float) -> np.ndarray:
        """Draw detection boxes on frame"""
        h, w = frame.shape[:2]
        
        # Draw detecting/stable plates (YELLOW)
        for det in self.current_detections:
            x1, y1, x2, y2 = det['bbox']
            is_stable = det.get('stable', False)
            
            if is_stable:
                # Solid yellow for stable
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 255), 3)
                label = f"STABIL {det['confidence']:.0%}"
            else:
                # Yellow for detecting
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 200, 255), 2)
                label = f"TESPIT {det['confidence']:.0%}"
            
            # Label background
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
            cv2.rectangle(frame, (x1, y1-th-8), (x1+tw+8, y1), (0, 200, 255), -1)
            cv2.putText(frame, label, (x1+4, y1-4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1)
        
        # Draw confirmed plate (GREEN) - show for 5 seconds with Turkish plate display
        if self.confirmed_plate and current_time - self.confirmed_time < 5.0:
            plate_text = self.confirmed_plate
            
            # Format as Turkish plate: TR 06 DBN 786
            formatted_plate = self._format_tr_plate(plate_text)
            
            if self.confirmed_bbox:
                x1, y1, x2, y2 = self.confirmed_bbox
                
                # Thick green box
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 4)
                
                # Draw virtual Turkish plate above bbox
                plate_w, plate_h = 280, 60
                plate_x = max(10, min(x1, w - plate_w - 10))
                plate_y = max(10, y1 - plate_h - 20)
                
                # Blue plate background (Turkish plate color)
                cv2.rectangle(frame, (plate_x, plate_y), (plate_x + plate_w, plate_y + plate_h), (180, 80, 0), -1)
                cv2.rectangle(frame, (plate_x, plate_y), (plate_x + plate_w, plate_y + plate_h), (255, 255, 255), 2)
                
                # TR badge on left
                cv2.rectangle(frame, (plate_x, plate_y), (plate_x + 35, plate_y + plate_h), (255, 100, 0), -1)
                cv2.putText(frame, "TR", (plate_x + 5, plate_y + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)
                
                # Plate text (white on blue)
                cv2.putText(frame, formatted_plate, (plate_x + 45, plate_y + 42), 
                           cv2.FONT_HERSHEY_SIMPLEX, 1.2, (255, 255, 255), 3)
                
                # "ONAYLANDI" badge below
                badge = "ONAYLANDI"
                (bw, bh), _ = cv2.getTextSize(badge, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
                badge_x = plate_x + (plate_w - bw) // 2
                badge_y = plate_y + plate_h + 25
                cv2.rectangle(frame, (badge_x - 5, badge_y - bh - 5), (badge_x + bw + 5, badge_y + 5), (0, 255, 0), -1)
                cv2.putText(frame, badge, (badge_x, badge_y), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
        
        # Draw stats overlay
        stats_text = f"FPS: {self.actual_fps} | Det: {len(self.current_detections)} | State: {self.detection_state.value}"
        cv2.putText(frame, stats_text, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        
        return frame
    
    def _format_tr_plate(self, plate: str) -> str:
        """Format plate as Turkish style: 06 DBN 786"""
        if not plate:
            return ""
        # Remove any existing spaces
        plate = plate.replace(" ", "").replace("-", "").upper()
        
        # Turkish plates: NN LLL NNNN or NN LL NNNN
        if len(plate) >= 7:
            # First 2 chars are city code
            city = plate[:2]
            rest = plate[2:]
            
            # Find where letters end and numbers begin at the end
            letters = ""
            numbers = ""
            for i, c in enumerate(rest):
                if c.isalpha():
                    letters += c
                else:
                    numbers = rest[i:]
                    break
            
            if letters and numbers:
                return f"{city} {letters} {numbers}"
        
        return plate
    
    def get_frame(self) -> Optional[bytes]:
        """Get current display frame as JPEG (with detection boxes)"""
        with self.frame_lock:
            if self.display_frame is None:
                return None
            ret, buffer = cv2.imencode('.jpg', self.display_frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
            return buffer.tobytes() if ret else None
    
    def get_frame_base64(self) -> Optional[str]:
        """Get current display frame as base64"""
        frame_bytes = self.get_frame()
        if frame_bytes:
            return base64.b64encode(frame_bytes).decode('utf-8')
        return None
    
    def get_status(self) -> Dict:
        """Get stream status"""
        return {
            'camera_id': self.camera_id,
            'connected': self.connected,
            'running': self.running,
            'fps': self.actual_fps,
            'frame_count': self.frame_count,
            'detection_state': self.detection_state.value,
            'current_detections': len(self.current_detections),
            'last_confirmed': self.confirmed_plate,
            'stats': self.stats
        }


class StreamManager:
    """Manage multiple camera streams"""
    
    _instance = None
    _lock = threading.Lock()
    
    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        
        self._initialized = True
        self.streams: Dict[str, CameraStream] = {}
        self.detection_queue = queue.Queue(maxsize=100)
    
    def start_stream(
        self,
        camera_id: str,
        source: str,
        username: str = None,
        password: str = None,
        roi: List[int] = None
    ) -> bool:
        """Start a camera stream"""
        try:
            # Stop existing stream if any
            if camera_id in self.streams:
                self.streams[camera_id].stop()
            
            # Create new stream
            stream = CameraStream(
                camera_id=camera_id,
                source=source,
                username=username,
                password=password,
                detection_callback=self._on_detection,
                process_fps=10,  # Process 10 frames per second
                roi=roi
            )
            
            stream.start()
            self.streams[camera_id] = stream
            
            logger.info(f"Stream started: {camera_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to start stream {camera_id}: {e}")
            return False
    
    def stop_stream(self, camera_id: str) -> bool:
        """Stop a camera stream"""
        if camera_id in self.streams:
            self.streams[camera_id].stop()
            del self.streams[camera_id]
            logger.info(f"Stream stopped: {camera_id}")
            return True
        return False
    
    # Aliases for server.py compatibility
    def add_camera(self, camera_id: str, stream_url: str = None, stream_type: str = 'rtsp', 
                   webcam_id: str = '0', username: str = None, password: str = None, roi: List[int] = None) -> bool:
        """Add and start a camera stream (alias for start_stream)"""
        # Determine source based on stream_type
        if stream_type == 'webcam':
            try:
                source = int(webcam_id) if webcam_id else 0
            except (ValueError, TypeError):
                source = 0
        else:
            source = stream_url
        
        return self.start_stream(camera_id, source, username, password, roi)
    
    def remove_camera(self, camera_id: str) -> bool:
        """Remove a camera stream (alias for stop_stream)"""
        return self.stop_stream(camera_id)
    
    def get_frame(self, camera_id: str) -> Optional[bytes]:
        """Get frame from stream"""
        if camera_id in self.streams:
            return self.streams[camera_id].get_frame()
        return None
    
    def get_frame_base64(self, camera_id: str) -> Optional[str]:
        """Get frame as base64"""
        if camera_id in self.streams:
            return self.streams[camera_id].get_frame_base64()
        return None
    
    def get_status(self) -> Dict:
        """Get all streams status"""
        return {
            camera_id: stream.get_status()
            for camera_id, stream in self.streams.items()
        }
    
    def get_detection(self, timeout: float = 0.1) -> Optional[PlateDetection]:
        """Get next detection from queue"""
        try:
            return self.detection_queue.get(timeout=timeout)
        except queue.Empty:
            return None
    
    def _on_detection(self, detection: PlateDetection):
        """Handle plate detection"""
        try:
            self.detection_queue.put_nowait(detection)
        except queue.Full:
            pass


# Global instance
_stream_manager = None

def get_stream_manager() -> StreamManager:
    """Get or create stream manager instance"""
    global _stream_manager
    if _stream_manager is None:
        _stream_manager = StreamManager()
    return _stream_manager
