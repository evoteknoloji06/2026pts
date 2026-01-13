"""
PlateGate Stream Processor
Real-time video stream processing with plate detection
"""

import cv2
import numpy as np
import threading
import queue
import time
import logging
import base64
from typing import Dict, Optional, Callable, List
from dataclasses import dataclass
from datetime import datetime

logger = logging.getLogger(__name__)


@dataclass
class PlateDetection:
    """Plate detection result"""
    camera_id: str
    plate: str
    plate_formatted: str
    confidence: float
    bbox: Optional[List[int]]
    timestamp: float
    frame_base64: Optional[str] = None


class CameraStream:
    """Single camera stream handler with plate detection"""
    
    def __init__(self, camera_id: str, source, stream_type: str = 'rtsp',
                 detection_callback: Callable = None, detection_interval: int = 15,
                 detection_cooldown: float = 2.0, roi: Optional[List[int]] = None):
        self.camera_id = camera_id
        self.source = source
        self.stream_type = stream_type
        self.detection_callback = detection_callback
        
        self.cap = None
        self.running = False
        self.thread = None
        
        # Frame data
        self.frame = None
        self.frame_lock = threading.Lock()
        self.frame_count = 0
        self.fps = 0
        self.last_frame_time = 0
        self.error_count = 0
        self.connected = False
        
        # Detection
        self.detection_enabled = True
        self.detection_interval = detection_interval  # Process every N frames
        self.detection_cooldown = detection_cooldown  # Seconds between same plate detections
        self.last_detection = None
        self.last_detection_time = 0
        self.last_detection_bbox = None  # Store bbox for drawing
        
        # ROI (Region of Interest) - [x1, y1, x2, y2]
        self.roi = roi
    
    def _build_source_url(self, url: str, username: str = None, password: str = None) -> str:
        """Build URL with credentials"""
        if username and password and '://' in url:
            protocol, rest = url.split('://', 1)
            return f"{protocol}://{username}:{password}@{rest}"
        return url
    
    def _capture_loop(self):
        """Main capture and detection loop"""
        from plate_engine import get_plate_engine
        engine = get_plate_engine()
        
        reconnect_delay = 1
        max_reconnect_delay = 30
        
        logger.info(f"[{self.camera_id}] Starting capture loop with source: {self.source} (type: {type(self.source)})")
        
        while self.running:
            try:
                # Open capture
                logger.info(f"[{self.camera_id}] Opening VideoCapture...")
                self.cap = cv2.VideoCapture(self.source)
                
                # Set properties for webcam
                if isinstance(self.source, int):
                    self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
                    self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
                    self.cap.set(cv2.CAP_PROP_FPS, 30)
                
                self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                
                if not self.cap.isOpened():
                    logger.error(f"[{self.camera_id}] Failed to open camera: {self.source}")
                    self.connected = False
                    self.error_count += 1
                    time.sleep(reconnect_delay)
                    reconnect_delay = min(reconnect_delay * 2, max_reconnect_delay)
                    continue
                
                # Connected
                self.connected = True
                self.error_count = 0
                reconnect_delay = 1
                logger.info(f"[{self.camera_id}] Stream connected successfully!")
                
                while self.running:
                    ret, frame = self.cap.read()
                    
                    if not ret:
                        logger.warning(f"[{self.camera_id}] Frame read failed")
                        self.connected = False
                        break
                    
                    # Update frame
                    current_time = time.time()
                    with self.frame_lock:
                        self.frame = frame.copy()
                        self.frame_count += 1
                        if self.last_frame_time > 0:
                            self.fps = 1.0 / (current_time - self.last_frame_time)
                        self.last_frame_time = current_time
                    
                    # Run detection
                    if (self.detection_enabled and 
                        self.frame_count % self.detection_interval == 0):
                        
                        # Use ROI if set
                        detect_frame = frame
                        roi_offset = (0, 0)
                        if self.roi:
                            rx1, ry1, rx2, ry2 = self.roi
                            h, w = frame.shape[:2]
                            rx1 = max(0, min(rx1, w))
                            ry1 = max(0, min(ry1, h))
                            rx2 = max(0, min(rx2, w))
                            ry2 = max(0, min(ry2, h))
                            if rx2 > rx1 and ry2 > ry1:
                                detect_frame = frame[ry1:ry2, rx1:rx2]
                                roi_offset = (rx1, ry1)
                        
                        results = engine.detect_and_read(detect_frame)
                        
                        for result in results:
                            plate = result['plate']
                            
                            # Check cooldown
                            if (self.last_detection == plate and 
                                current_time - self.last_detection_time < self.detection_cooldown):
                                continue
                            
                            # Adjust bbox for ROI offset
                            bbox = result.get('bbox')
                            if bbox and roi_offset != (0, 0):
                                bbox = [
                                    bbox[0] + roi_offset[0],
                                    bbox[1] + roi_offset[1],
                                    bbox[2] + roi_offset[0],
                                    bbox[3] + roi_offset[1]
                                ]
                            
                            # New detection
                            self.last_detection = plate
                            self.last_detection_time = current_time
                            self.last_detection_bbox = bbox
                            
                            # Log to terminal with visible format
                            print(f"\n{'='*50}")
                            print(f"🚗 PLAKA TESPİT EDİLDİ!")
                            print(f"   Plaka: {plate}")
                            print(f"   Güven: {result['confidence']:.2%}")
                            print(f"   Kamera: {self.camera_id}")
                            print(f"   Zaman: {time.strftime('%H:%M:%S')}")
                            print(f"{'='*50}\n")
                            
                            logger.info(f"[{self.camera_id}] ✅ DETECTED: {plate} ({result['confidence']:.2f})")
                            
                            # Create frame thumbnail
                            frame_b64 = None
                            try:
                                _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
                                frame_b64 = base64.b64encode(buffer).decode('utf-8')
                            except:
                                pass
                            
                            detection = PlateDetection(
                                camera_id=self.camera_id,
                                plate=plate,
                                plate_formatted=result['plate_formatted'],
                                confidence=result['confidence'],
                                bbox=result.get('bbox'),
                                timestamp=current_time,
                                frame_base64=frame_b64
                            )
                            
                            logger.info(f"[{self.camera_id}] Detected: {plate} ({result['confidence']:.2f})")
                            
                            if self.detection_callback:
                                try:
                                    self.detection_callback(detection)
                                except Exception as e:
                                    logger.error(f"Detection callback error: {e}")
                    
                    # Small delay
                    time.sleep(0.01)
                    
            except Exception as e:
                logger.error(f"[{self.camera_id}] Stream error: {e}")
                self.connected = False
                self.error_count += 1
            finally:
                if self.cap:
                    self.cap.release()
                    self.cap = None
        
        logger.info(f"[{self.camera_id}] Capture loop ended")
    
    def start(self):
        """Start stream capture"""
        if self.running:
            return
        
        self.running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()
        logger.info(f"[{self.camera_id}] Started")
    
    def stop(self):
        """Stop stream capture"""
        self.running = False
        if self.thread:
            self.thread.join(timeout=5)
        if self.cap:
            self.cap.release()
        logger.info(f"[{self.camera_id}] Stopped")
    
    def get_frame(self) -> Optional[bytes]:
        """Get current frame as JPEG with detection boxes"""
        with self.frame_lock:
            if self.frame is None:
                return None
            
            display_frame = self.frame.copy()
            
            # Draw last detection box if recent (within 2 seconds)
            if (self.last_detection and 
                self.last_detection_bbox and 
                time.time() - self.last_detection_time < 2.0):
                
                x1, y1, x2, y2 = self.last_detection_bbox
                # Draw green box for detection
                cv2.rectangle(display_frame, (x1, y1), (x2, y2), (0, 255, 0), 3)
                
                # Draw plate text background
                text = self.last_detection
                font = cv2.FONT_HERSHEY_SIMPLEX
                font_scale = 0.8
                thickness = 2
                (text_w, text_h), _ = cv2.getTextSize(text, font, font_scale, thickness)
                
                # Background rectangle
                cv2.rectangle(display_frame, (x1, y1 - text_h - 10), (x1 + text_w + 10, y1), (0, 255, 0), -1)
                # Text
                cv2.putText(display_frame, text, (x1 + 5, y1 - 5), font, font_scale, (0, 0, 0), thickness)
            
            # Draw ROI if set
            if self.roi:
                rx1, ry1, rx2, ry2 = self.roi
                cv2.rectangle(display_frame, (rx1, ry1), (rx2, ry2), (255, 255, 0), 2)
                cv2.putText(display_frame, "ROI", (rx1 + 5, ry1 + 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 0), 1)
            
            ret, buffer = cv2.imencode('.jpg', display_frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
            return buffer.tobytes() if ret else None
    
    def get_frame_base64(self) -> Optional[str]:
        """Get current frame as base64"""
        frame_bytes = self.get_frame()
        if frame_bytes:
            return base64.b64encode(frame_bytes).decode('utf-8')
        return None
    
    def get_status(self) -> Dict:
        """Get stream status"""
        return {
            'camera_id': self.camera_id,
            'running': self.running,
            'connected': self.connected,
            'fps': round(self.fps, 1),
            'frame_count': self.frame_count,
            'error_count': self.error_count,
            'has_frame': self.frame is not None,
            'last_detection': self.last_detection,
            'detection_enabled': self.detection_enabled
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
        self._callbacks = []
    
    def add_detection_callback(self, callback: Callable):
        """Add global detection callback"""
        self._callbacks.append(callback)
    
    def _on_detection(self, detection: PlateDetection):
        """Handle plate detection"""
        # Add to queue
        try:
            self.detection_queue.put_nowait(detection)
        except queue.Full:
            # Remove oldest and add new
            try:
                self.detection_queue.get_nowait()
                self.detection_queue.put_nowait(detection)
            except:
                pass
        
        # Call global callbacks
        for callback in self._callbacks:
            try:
                callback(detection)
            except Exception as e:
                logger.error(f"Detection callback error: {e}")
    
    def add_camera(self, camera_id: str, stream_url: str = None, 
                   stream_type: str = 'rtsp', webcam_id: str = '0',
                   username: str = None, password: str = None,
                   detection_interval: int = 15, detection_cooldown: float = 2.0,
                   roi: Optional[List[int]] = None) -> bool:
        """Add a camera stream"""
        with self._lock:
            if camera_id in self.streams:
                logger.warning(f"Camera {camera_id} already exists")
                return False
            
            # Build source
            if stream_type == 'webcam':
                source = int(webcam_id) if webcam_id and webcam_id.isdigit() else 0
            else:
                if not stream_url:
                    logger.error(f"No URL for camera {camera_id}")
                    return False
                
                if username and password and '://' in stream_url:
                    protocol, rest = stream_url.split('://', 1)
                    source = f"{protocol}://{username}:{password}@{rest}"
                else:
                    source = stream_url
            
            stream = CameraStream(
                camera_id=camera_id,
                source=source,
                stream_type=stream_type,
                detection_callback=self._on_detection,
                detection_interval=detection_interval,
                detection_cooldown=detection_cooldown,
                roi=roi
            )
            
            self.streams[camera_id] = stream
            stream.start()
            
            logger.info(f"Added camera {camera_id}")
            return True
    
    def remove_camera(self, camera_id: str) -> bool:
        """Remove a camera stream"""
        with self._lock:
            if camera_id not in self.streams:
                return False
            
            stream = self.streams.pop(camera_id)
            stream.stop()
            
            logger.info(f"Removed camera {camera_id}")
            return True
    
    def get_frame(self, camera_id: str) -> Optional[bytes]:
        """Get frame from camera"""
        stream = self.streams.get(camera_id)
        return stream.get_frame() if stream else None
    
    def get_frame_base64(self, camera_id: str) -> Optional[str]:
        """Get frame as base64"""
        stream = self.streams.get(camera_id)
        return stream.get_frame_base64() if stream else None
    
    def get_detections(self, max_items: int = 10) -> List[PlateDetection]:
        """Get recent detections"""
        detections = []
        while len(detections) < max_items:
            try:
                det = self.detection_queue.get_nowait()
                detections.append(det)
            except queue.Empty:
                break
        return detections
    
    def get_status(self, camera_id: str = None) -> Dict:
        """Get stream status"""
        if camera_id:
            stream = self.streams.get(camera_id)
            return stream.get_status() if stream else None
        return {cid: s.get_status() for cid, s in self.streams.items()}
    
    def set_detection_enabled(self, camera_id: str, enabled: bool):
        """Enable/disable detection for camera"""
        stream = self.streams.get(camera_id)
        if stream:
            stream.detection_enabled = enabled
    
    def stop_all(self):
        """Stop all streams"""
        for stream in self.streams.values():
            stream.stop()
        self.streams.clear()
        logger.info("All streams stopped")


# Singleton getter
def get_stream_manager() -> StreamManager:
    """Get stream manager singleton"""
    return StreamManager()
