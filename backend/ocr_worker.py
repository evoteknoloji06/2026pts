"""
PlateGate OCR Worker Module
EasyOCR based license plate recognition for Turkish plates
"""

import easyocr
import cv2
import numpy as np
import re
import logging
from typing import Optional, Tuple, List
import threading
import queue
import time

logger = logging.getLogger(__name__)

# Turkish plate regex pattern: 01-81 city code + letters + numbers
TURKISH_PLATE_PATTERN = re.compile(r'^([0-8][0-9]|0[1-9]|[1-7][0-9]|8[01])\s*([A-Z]{1,3})\s*(\d{2,4})$')

class PlateOCR:
    """EasyOCR based plate recognition"""
    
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
        self.reader = None
        self.gpu_available = False
        self._init_reader()
    
    def _init_reader(self):
        """Initialize EasyOCR reader"""
        try:
            # Try GPU first
            self.reader = easyocr.Reader(['en'], gpu=True)
            self.gpu_available = True
            logger.info("EasyOCR initialized with GPU support")
        except Exception as e:
            logger.warning(f"GPU not available, using CPU: {e}")
            try:
                self.reader = easyocr.Reader(['en'], gpu=False)
                self.gpu_available = False
                logger.info("EasyOCR initialized with CPU")
            except Exception as e2:
                logger.error(f"Failed to initialize EasyOCR: {e2}")
                self.reader = None
    
    def preprocess_image(self, image: np.ndarray) -> np.ndarray:
        """Preprocess image for better OCR results"""
        # Convert to grayscale
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
        
        # Apply bilateral filter to reduce noise while keeping edges sharp
        filtered = cv2.bilateralFilter(gray, 11, 17, 17)
        
        # Apply adaptive thresholding
        thresh = cv2.adaptiveThreshold(
            filtered, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        
        return thresh
    
    def find_plate_contours(self, image: np.ndarray) -> List[np.ndarray]:
        """Find potential plate regions using contour detection"""
        # Preprocess
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
        
        # Edge detection
        edges = cv2.Canny(gray, 30, 200)
        
        # Find contours
        contours, _ = cv2.findContours(edges, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        
        plate_candidates = []
        for contour in contours:
            # Approximate contour
            approx = cv2.approxPolyDP(contour, 0.02 * cv2.arcLength(contour, True), True)
            
            # Check if it's a rectangle (4 corners)
            if len(approx) == 4:
                x, y, w, h = cv2.boundingRect(approx)
                aspect_ratio = w / float(h)
                
                # Turkish plates have aspect ratio around 4.5-5.5
                if 2.0 < aspect_ratio < 7.0 and w > 100 and h > 20:
                    plate_candidates.append(image[y:y+h, x:x+w])
        
        return plate_candidates
    
    def normalize_plate(self, text: str) -> str:
        """Normalize plate text to standard format"""
        # Remove all non-alphanumeric characters
        text = re.sub(r'[^A-Z0-9]', '', text.upper())
        
        # Common OCR mistakes correction
        replacements = {
            'O': '0', 'I': '1', 'S': '5', 'B': '8',
            'G': '6', 'Z': '2', 'Q': '0'
        }
        
        # Only replace in number sections
        if len(text) >= 2:
            # First 2 chars should be numbers (city code)
            city_code = text[:2]
            for old, new in replacements.items():
                city_code = city_code.replace(old, new)
            
            rest = text[2:]
            text = city_code + rest
        
        return text
    
    def validate_turkish_plate(self, plate: str) -> Tuple[bool, float]:
        """Validate if text matches Turkish plate format"""
        normalized = self.normalize_plate(plate)
        
        # Check pattern
        match = TURKISH_PLATE_PATTERN.match(normalized)
        if match:
            return True, 0.95
        
        # Partial match - might be valid but OCR error
        if len(normalized) >= 6 and normalized[:2].isdigit():
            return True, 0.7
        
        return False, 0.0
    
    def read_plate(self, image: np.ndarray) -> Tuple[Optional[str], float]:
        """
        Read license plate from image
        Returns: (plate_text, confidence)
        """
        if self.reader is None:
            logger.error("OCR reader not initialized")
            return None, 0.0
        
        try:
            # Try direct OCR first
            results = self.reader.readtext(image, detail=1)
            
            best_plate = None
            best_confidence = 0.0
            
            for (bbox, text, confidence) in results:
                # Normalize and validate
                normalized = self.normalize_plate(text)
                is_valid, validation_score = self.validate_turkish_plate(normalized)
                
                if is_valid:
                    combined_confidence = confidence * validation_score
                    if combined_confidence > best_confidence:
                        best_plate = normalized
                        best_confidence = combined_confidence
            
            # If no valid plate found, try with preprocessing
            if best_plate is None:
                preprocessed = self.preprocess_image(image)
                results = self.reader.readtext(preprocessed, detail=1)
                
                for (bbox, text, confidence) in results:
                    normalized = self.normalize_plate(text)
                    is_valid, validation_score = self.validate_turkish_plate(normalized)
                    
                    if is_valid:
                        combined_confidence = confidence * validation_score
                        if combined_confidence > best_confidence:
                            best_plate = normalized
                            best_confidence = combined_confidence
            
            # If still no plate, try contour detection
            if best_plate is None:
                candidates = self.find_plate_contours(image)
                for candidate in candidates[:5]:  # Check top 5 candidates
                    results = self.reader.readtext(candidate, detail=1)
                    for (bbox, text, confidence) in results:
                        normalized = self.normalize_plate(text)
                        is_valid, validation_score = self.validate_turkish_plate(normalized)
                        
                        if is_valid:
                            combined_confidence = confidence * validation_score
                            if combined_confidence > best_confidence:
                                best_plate = normalized
                                best_confidence = combined_confidence
            
            return best_plate, best_confidence
            
        except Exception as e:
            logger.error(f"OCR error: {e}")
            return None, 0.0
    
    def read_plate_from_file(self, filepath: str) -> Tuple[Optional[str], float]:
        """Read plate from image file"""
        try:
            image = cv2.imread(filepath)
            if image is None:
                return None, 0.0
            return self.read_plate(image)
        except Exception as e:
            logger.error(f"Error reading image file: {e}")
            return None, 0.0
    
    def read_plate_from_bytes(self, image_bytes: bytes) -> Tuple[Optional[str], float]:
        """Read plate from image bytes"""
        try:
            nparr = np.frombuffer(image_bytes, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if image is None:
                return None, 0.0
            return self.read_plate(image)
        except Exception as e:
            logger.error(f"Error decoding image bytes: {e}")
            return None, 0.0


class StreamProcessor:
    """Process video streams for plate detection"""
    
    def __init__(self, ocr: PlateOCR):
        self.ocr = ocr
        self.streams = {}
        self.running = False
        self.detection_queue = queue.Queue()
        self._threads = {}
    
    def add_stream(self, camera_id: str, stream_url: str, stream_type: str = 'rtsp',
                   username: str = None, password: str = None, webcam_id: str = '0'):
        """Add a video stream to process"""
        if stream_type == 'webcam':
            source = int(webcam_id) if webcam_id.isdigit() else 0
        else:
            # Build RTSP URL with credentials
            if username and password:
                # Parse URL and insert credentials
                if '://' in stream_url:
                    protocol, rest = stream_url.split('://', 1)
                    source = f"{protocol}://{username}:{password}@{rest}"
                else:
                    source = stream_url
            else:
                source = stream_url
        
        self.streams[camera_id] = {
            'source': source,
            'type': stream_type,
            'active': True,
            'last_detection': None
        }
        
        logger.info(f"Added stream for camera {camera_id}: {stream_type}")
    
    def remove_stream(self, camera_id: str):
        """Remove a video stream"""
        if camera_id in self.streams:
            self.streams[camera_id]['active'] = False
            del self.streams[camera_id]
            logger.info(f"Removed stream for camera {camera_id}")
    
    def _process_stream(self, camera_id: str):
        """Process a single stream (runs in thread)"""
        stream_info = self.streams.get(camera_id)
        if not stream_info:
            return
        
        cap = cv2.VideoCapture(stream_info['source'])
        
        if not cap.isOpened():
            logger.error(f"Failed to open stream for camera {camera_id}")
            return
        
        frame_count = 0
        detection_interval = 30  # Process every 30 frames
        
        while self.running and stream_info.get('active', False):
            ret, frame = cap.read()
            if not ret:
                logger.warning(f"Failed to read frame from camera {camera_id}")
                time.sleep(1)
                # Try to reconnect
                cap.release()
                cap = cv2.VideoCapture(stream_info['source'])
                continue
            
            frame_count += 1
            
            # Process every N frames
            if frame_count % detection_interval == 0:
                plate, confidence = self.ocr.read_plate(frame)
                
                if plate and confidence > 0.6:
                    # Avoid duplicate detections
                    last = stream_info.get('last_detection')
                    if last != plate:
                        stream_info['last_detection'] = plate
                        self.detection_queue.put({
                            'camera_id': camera_id,
                            'plate': plate,
                            'confidence': confidence,
                            'timestamp': time.time()
                        })
                        logger.info(f"Detected plate {plate} (conf: {confidence:.2f}) on camera {camera_id}")
        
        cap.release()
        logger.info(f"Stream processing stopped for camera {camera_id}")
    
    def start(self):
        """Start processing all streams"""
        self.running = True
        
        for camera_id in self.streams:
            thread = threading.Thread(
                target=self._process_stream,
                args=(camera_id,),
                daemon=True
            )
            thread.start()
            self._threads[camera_id] = thread
        
        logger.info(f"Started processing {len(self.streams)} streams")
    
    def stop(self):
        """Stop all stream processing"""
        self.running = False
        
        for thread in self._threads.values():
            thread.join(timeout=5)
        
        self._threads.clear()
        logger.info("Stopped all stream processing")
    
    def get_detections(self) -> List[dict]:
        """Get all pending detections"""
        detections = []
        while not self.detection_queue.empty():
            try:
                detections.append(self.detection_queue.get_nowait())
            except queue.Empty:
                break
        return detections


# Singleton instances
_ocr_instance = None
_stream_processor = None

def get_ocr() -> PlateOCR:
    """Get OCR singleton instance"""
    global _ocr_instance
    if _ocr_instance is None:
        _ocr_instance = PlateOCR()
    return _ocr_instance

def get_stream_processor() -> StreamProcessor:
    """Get stream processor singleton instance"""
    global _stream_processor
    if _stream_processor is None:
        _stream_processor = StreamProcessor(get_ocr())
    return _stream_processor
