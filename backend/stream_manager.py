"""
PlateGate Stream Manager
Manages RTSP and Webcam streams with frame capture
"""

import cv2
import threading
import time
import logging
import base64
from typing import Dict, Optional, Callable
from collections import deque

logger = logging.getLogger(__name__)


class CameraStream:
    """Single camera stream handler"""
    
    def __init__(self, camera_id: str, source, stream_type: str = 'rtsp'):
        self.camera_id = camera_id
        self.source = source
        self.stream_type = stream_type
        self.cap = None
        self.running = False
        self.thread = None
        self.frame = None
        self.frame_lock = threading.Lock()
        self.last_frame_time = 0
        self.fps = 0
        self.frame_count = 0
        self.error_count = 0
        self.max_errors = 10
        self._callbacks = []
    
    def add_callback(self, callback: Callable):
        """Add frame callback"""
        self._callbacks.append(callback)
    
    def remove_callback(self, callback: Callable):
        """Remove frame callback"""
        if callback in self._callbacks:
            self._callbacks.remove(callback)
    
    def _capture_loop(self):
        """Main capture loop"""
        reconnect_delay = 1
        
        while self.running:
            try:
                self.cap = cv2.VideoCapture(self.source)
                
                if not self.cap.isOpened():
                    logger.error(f"[{self.camera_id}] Failed to open stream: {self.source}")
                    self.error_count += 1
                    if self.error_count >= self.max_errors:
                        logger.error(f"[{self.camera_id}] Max errors reached, stopping")
                        break
                    time.sleep(reconnect_delay)
                    reconnect_delay = min(reconnect_delay * 2, 30)
                    continue
                
                # Reset on successful connection
                reconnect_delay = 1
                self.error_count = 0
                logger.info(f"[{self.camera_id}] Stream connected")
                
                # Set buffer size to minimize latency
                self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                
                while self.running:
                    ret, frame = self.cap.read()
                    
                    if not ret:
                        logger.warning(f"[{self.camera_id}] Failed to read frame")
                        break
                    
                    # Update frame
                    with self.frame_lock:
                        self.frame = frame
                        self.frame_count += 1
                        current_time = time.time()
                        if self.last_frame_time > 0:
                            self.fps = 1.0 / (current_time - self.last_frame_time)
                        self.last_frame_time = current_time
                    
                    # Call callbacks
                    for callback in self._callbacks:
                        try:
                            callback(self.camera_id, frame)
                        except Exception as e:
                            logger.error(f"[{self.camera_id}] Callback error: {e}")
                    
                    # Small delay to prevent CPU overload
                    time.sleep(0.01)
                
            except Exception as e:
                logger.error(f"[{self.camera_id}] Stream error: {e}")
                self.error_count += 1
            finally:
                if self.cap:
                    self.cap.release()
                    self.cap = None
        
        logger.info(f"[{self.camera_id}] Capture loop ended")
    
    def start(self):
        """Start capturing"""
        if self.running:
            return
        
        self.running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()
        logger.info(f"[{self.camera_id}] Started stream capture")
    
    def stop(self):
        """Stop capturing"""
        self.running = False
        if self.thread:
            self.thread.join(timeout=5)
        if self.cap:
            self.cap.release()
        logger.info(f"[{self.camera_id}] Stopped stream capture")
    
    def get_frame(self) -> Optional[bytes]:
        """Get current frame as JPEG bytes"""
        with self.frame_lock:
            if self.frame is None:
                return None
            
            # Encode as JPEG
            ret, buffer = cv2.imencode('.jpg', self.frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
            if not ret:
                return None
            
            return buffer.tobytes()
    
    def get_frame_base64(self) -> Optional[str]:
        """Get current frame as base64 string"""
        frame_bytes = self.get_frame()
        if frame_bytes is None:
            return None
        return base64.b64encode(frame_bytes).decode('utf-8')
    
    def get_status(self) -> dict:
        """Get stream status"""
        return {
            'camera_id': self.camera_id,
            'running': self.running,
            'connected': self.cap is not None and self.cap.isOpened() if self.cap else False,
            'fps': round(self.fps, 1),
            'frame_count': self.frame_count,
            'error_count': self.error_count,
            'has_frame': self.frame is not None
        }


class StreamManager:
    """Manage multiple camera streams"""
    
    def __init__(self):
        self.streams: Dict[str, CameraStream] = {}
        self._lock = threading.Lock()
    
    def add_camera(self, camera_id: str, stream_url: str = None, stream_type: str = 'rtsp',
                   webcam_id: str = '0', username: str = None, password: str = None) -> bool:
        """Add a camera stream"""
        with self._lock:
            if camera_id in self.streams:
                logger.warning(f"Camera {camera_id} already exists")
                return False
            
            # Build source
            if stream_type == 'webcam':
                source = int(webcam_id) if webcam_id and webcam_id.isdigit() else 0
            else:
                # Build RTSP URL with credentials
                if stream_url:
                    if username and password and '://' in stream_url:
                        protocol, rest = stream_url.split('://', 1)
                        source = f"{protocol}://{username}:{password}@{rest}"
                    else:
                        source = stream_url
                else:
                    logger.error(f"No stream URL for camera {camera_id}")
                    return False
            
            stream = CameraStream(camera_id, source, stream_type)
            self.streams[camera_id] = stream
            stream.start()
            
            logger.info(f"Added camera {camera_id} ({stream_type})")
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
        """Get current frame from camera"""
        stream = self.streams.get(camera_id)
        if stream:
            return stream.get_frame()
        return None
    
    def get_frame_base64(self, camera_id: str) -> Optional[str]:
        """Get current frame as base64"""
        stream = self.streams.get(camera_id)
        if stream:
            return stream.get_frame_base64()
        return None
    
    def get_all_status(self) -> Dict[str, dict]:
        """Get status of all streams"""
        return {cid: stream.get_status() for cid, stream in self.streams.items()}
    
    def add_frame_callback(self, camera_id: str, callback: Callable):
        """Add callback for frame events"""
        stream = self.streams.get(camera_id)
        if stream:
            stream.add_callback(callback)
    
    def stop_all(self):
        """Stop all streams"""
        for stream in self.streams.values():
            stream.stop()
        self.streams.clear()
        logger.info("Stopped all streams")


# Singleton instance
_stream_manager = None

def get_stream_manager() -> StreamManager:
    """Get stream manager singleton"""
    global _stream_manager
    if _stream_manager is None:
        _stream_manager = StreamManager()
    return _stream_manager
