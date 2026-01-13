"""
PlateGate Professional LPR Engine
OpenVINO Detection + EasyOCR Recognition (ROI only)

Architecture:
- OpenVINO: Plate bounding box detection only
- EasyOCR: Character recognition on cropped plate region only
- No full-frame OCR
- Multi-frame stability check before OCR
- Majority voting for final result
"""

import cv2
import numpy as np
import threading
import logging
import time
import re
from typing import List, Dict, Tuple, Optional
from collections import Counter
from pathlib import Path

logger = logging.getLogger(__name__)

# Constants
PLATE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
TURKISH_CITY_CODES = [str(i).zfill(2) for i in range(1, 82)]


class OpenVINODetector:
    """OpenVINO-based plate detection using YOLOv8 model"""
    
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
        self.net = None
        self.input_layer = None
        self.output_layer = None
        self.loaded = False
        
    def load_model(self, model_path: str = None) -> bool:
        """Load OpenVINO model"""
        try:
            from openvino.runtime import Core
            
            if model_path is None:
                model_path = Path(__file__).parent / "models" / "license_plate_detector.xml"
            
            if not Path(model_path).exists():
                logger.error(f"Model not found: {model_path}")
                return False
            
            core = Core()
            model = core.read_model(str(model_path))
            self.net = core.compile_model(model, "CPU")
            
            self.input_layer = self.net.input(0)
            self.output_layer = self.net.output(0)
            
            self.loaded = True
            logger.info("OpenVINO model loaded successfully")
            return True
            
        except Exception as e:
            logger.error(f"Failed to load OpenVINO model: {e}")
            return False
    
    def detect(self, image: np.ndarray, conf_threshold: float = 0.5) -> List[Dict]:
        """
        Detect license plates in image using YOLOv8 OpenVINO model
        Returns list of detections with bbox and confidence
        """
        if not self.loaded:
            if not self.load_model():
                return []
        
        try:
            # Get input shape from model (YOLOv8: NCHW format)
            input_shape = self.input_layer.shape
            h, w = input_shape[2], input_shape[3]  # 640x640 for YOLOv8
            
            # Preprocess
            original_h, original_w = image.shape[:2]
            
            # Letterbox resize to maintain aspect ratio
            scale = min(w / original_w, h / original_h)
            new_w, new_h = int(original_w * scale), int(original_h * scale)
            resized = cv2.resize(image, (new_w, new_h))
            
            # Create padded image
            padded = np.full((h, w, 3), 114, dtype=np.uint8)
            pad_x = (w - new_w) // 2
            pad_y = (h - new_h) // 2
            padded[pad_y:pad_y+new_h, pad_x:pad_x+new_w] = resized
            
            # Normalize and transpose (HWC -> CHW)
            input_image = padded.astype(np.float32) / 255.0
            input_image = input_image.transpose(2, 0, 1)
            input_image = np.expand_dims(input_image, axis=0)
            
            # Inference
            result = self.net([input_image])[self.output_layer]
            
            # YOLOv8 output format: [1, 5, 8400] -> transpose to [8400, 5]
            output = result[0].T
            
            # Parse detections
            detections = []
            for detection in output:
                confidence = float(detection[4])
                if confidence > conf_threshold:
                    # Convert from center format to corner format
                    cx, cy, bw, bh = detection[:4]
                    
                    # Remove padding and scale back to original
                    cx = (cx - pad_x) / scale
                    cy = (cy - pad_y) / scale
                    bw = bw / scale
                    bh = bh / scale
                    
                    x1 = int(cx - bw / 2)
                    y1 = int(cy - bh / 2)
                    x2 = int(cx + bw / 2)
                    y2 = int(cy + bh / 2)
                    
                    # Validate bbox
                    x1 = max(0, min(x1, original_w))
                    y1 = max(0, min(y1, original_h))
                    x2 = max(0, min(x2, original_w))
                    y2 = max(0, min(y2, original_h))
                    
                    if x2 > x1 + 20 and y2 > y1 + 10:  # Minimum plate size
                        detections.append({
                            'bbox': [x1, y1, x2, y2],
                            'confidence': confidence
                        })
            
            # NMS
            detections.sort(key=lambda x: x['confidence'], reverse=True)
            final_detections = []
            for det in detections:
                is_duplicate = False
                for existing in final_detections:
                    if self._iou(det['bbox'], existing['bbox']) > 0.5:
                        is_duplicate = True
                        break
                if not is_duplicate:
                    final_detections.append(det)
            
            return final_detections
            
        except Exception as e:
            logger.error(f"Detection error: {e}")
            return []
    
    def _iou(self, box1: List[int], box2: List[int]) -> float:
        """Calculate IoU between two boxes"""
        x1 = max(box1[0], box2[0])
        y1 = max(box1[1], box2[1])
        x2 = min(box1[2], box2[2])
        y2 = min(box1[3], box2[3])
        
        inter_area = max(0, x2 - x1) * max(0, y2 - y1)
        box1_area = (box1[2] - box1[0]) * (box1[3] - box1[1])
        box2_area = (box2[2] - box2[0]) * (box2[3] - box2[1])
        
        union_area = box1_area + box2_area - inter_area
        return inter_area / union_area if union_area > 0 else 0


class PlateOCR:
    """EasyOCR-based character recognition - ROI only, no full frame"""
    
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
        self.ready = False
        self._init_ocr()
    
    def _init_ocr(self):
        """Initialize EasyOCR with allowlist"""
        try:
            import easyocr
            
            # Only allow plate characters
            self.reader = easyocr.Reader(
                ['en'], 
                gpu=False, 
                verbose=False
            )
            self.ready = True
            logger.info("EasyOCR initialized with plate character allowlist")
            
        except Exception as e:
            logger.error(f"Failed to initialize EasyOCR: {e}")
            self.ready = False
    
    def read_plate_crop(self, plate_crop: np.ndarray) -> Tuple[str, float]:
        """
        Read text from cropped plate image ONLY
        Never call this with full frame!
        
        Args:
            plate_crop: Cropped plate region from OpenVINO bbox
            
        Returns:
            (plate_text, confidence)
        """
        if not self.ready or self.reader is None:
            return "", 0.0
        
        if plate_crop is None or plate_crop.size == 0:
            return "", 0.0
        
        try:
            # Preprocess crop for better OCR
            processed = self._preprocess_crop(plate_crop)
            
            # OCR with allowlist - only plate characters
            results = self.reader.readtext(
                processed,
                detail=1,
                allowlist=PLATE_CHARS,
                paragraph=False,
                min_size=10,
                text_threshold=0.5,
                low_text=0.3
            )
            
            if not results:
                return "", 0.0
            
            # Combine all detected text
            texts = []
            confidences = []
            
            for (bbox, text, confidence) in results:
                if text and confidence > 0.3:
                    # Clean text
                    clean_text = self._clean_plate_text(text)
                    if clean_text:
                        texts.append(clean_text)
                        confidences.append(confidence)
            
            if not texts:
                return "", 0.0
            
            combined_text = ''.join(texts)
            avg_confidence = sum(confidences) / len(confidences)
            
            # Format as Turkish plate
            formatted = self._format_turkish_plate(combined_text)
            
            return formatted, avg_confidence
            
        except Exception as e:
            logger.error(f"OCR error: {e}")
            return "", 0.0
    
    def _preprocess_crop(self, crop: np.ndarray) -> np.ndarray:
        """Preprocess plate crop for better OCR"""
        # Resize if too small
        h, w = crop.shape[:2]
        if w < 100:
            scale = 100 / w
            crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        # Convert to grayscale
        if len(crop.shape) == 3:
            gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        else:
            gray = crop
        
        # Enhance contrast
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        
        # Denoise
        denoised = cv2.fastNlMeansDenoising(enhanced, h=10)
        
        # Sharpen
        kernel = np.array([[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]])
        sharpened = cv2.filter2D(denoised, -1, kernel)
        
        return sharpened
    
    def _clean_plate_text(self, text: str) -> str:
        """Clean OCR output"""
        text = text.upper().strip()
        text = text.replace(' ', '').replace('-', '')
        
        # Common OCR corrections
        corrections = {
            'O': '0', 'I': '1', 'L': '1', 'S': '5', 'B': '8',
            'G': '6', 'Z': '2', 'Q': '0', 'D': '0'
        }
        
        result = []
        for i, char in enumerate(text):
            if char in PLATE_CHARS:
                result.append(char)
            elif char in corrections:
                # Smart correction based on position
                if i < 2:  # First 2 chars are city code (numbers)
                    result.append(corrections.get(char, char))
                elif i >= len(text) - 4:  # Last chars are numbers
                    result.append(corrections.get(char, char))
                else:
                    result.append(char)
        
        return ''.join(result)
    
    def _format_turkish_plate(self, text: str) -> str:
        """Format as Turkish plate: XX YYY ZZZZ or XX YY ZZZZ"""
        if len(text) < 7:
            return text
        
        # Check if starts with valid city code
        if text[:2] in TURKISH_CITY_CODES:
            return text
        
        return text


class PlateTracker:
    """Track plate detections for stability check"""
    
    def __init__(self, stability_frames: int = 3, iou_threshold: float = 0.6):
        self.stability_frames = stability_frames
        self.iou_threshold = iou_threshold
        self.tracked_plates = {}  # bbox -> {count, last_seen, bbox_history}
        self.max_age = 1.0  # seconds
    
    def update(self, detections: List[Dict], current_time: float) -> List[Dict]:
        """
        Update tracker and return stable detections
        
        Returns detections that have been stable for required frames
        """
        # Clean old tracks
        self._cleanup(current_time)
        
        stable_detections = []
        
        for det in detections:
            bbox = tuple(det['bbox'])
            matched = False
            
            # Find matching existing track
            for tracked_bbox, track_info in list(self.tracked_plates.items()):
                iou = self._iou(list(bbox), list(tracked_bbox))
                if iou >= self.iou_threshold:
                    # Update existing track
                    track_info['count'] += 1
                    track_info['last_seen'] = current_time
                    track_info['confidence'] = det['confidence']
                    track_info['bbox_history'].append(bbox)
                    
                    # Check if stable
                    if track_info['count'] >= self.stability_frames:
                        # Average bbox from history
                        avg_bbox = self._average_bbox(track_info['bbox_history'][-self.stability_frames:])
                        stable_detections.append({
                            'bbox': avg_bbox,
                            'confidence': det['confidence'],
                            'stable': True,
                            'track_id': id(track_info)
                        })
                    
                    matched = True
                    break
            
            if not matched:
                # New track
                self.tracked_plates[bbox] = {
                    'count': 1,
                    'last_seen': current_time,
                    'confidence': det['confidence'],
                    'bbox_history': [bbox]
                }
        
        return stable_detections
    
    def _cleanup(self, current_time: float):
        """Remove old tracks"""
        to_remove = []
        for bbox, info in self.tracked_plates.items():
            if current_time - info['last_seen'] > self.max_age:
                to_remove.append(bbox)
        for bbox in to_remove:
            del self.tracked_plates[bbox]
    
    def _iou(self, box1: List[int], box2: List[int]) -> float:
        """Calculate IoU"""
        x1 = max(box1[0], box2[0])
        y1 = max(box1[1], box2[1])
        x2 = min(box1[2], box2[2])
        y2 = min(box1[3], box2[3])
        
        inter_area = max(0, x2 - x1) * max(0, y2 - y1)
        box1_area = (box1[2] - box1[0]) * (box1[3] - box1[1])
        box2_area = (box2[2] - box2[0]) * (box2[3] - box2[1])
        
        union_area = box1_area + box2_area - inter_area
        return inter_area / union_area if union_area > 0 else 0
    
    def _average_bbox(self, bboxes: List[tuple]) -> List[int]:
        """Calculate average bbox"""
        if not bboxes:
            return [0, 0, 0, 0]
        
        x1 = int(sum(b[0] for b in bboxes) / len(bboxes))
        y1 = int(sum(b[1] for b in bboxes) / len(bboxes))
        x2 = int(sum(b[2] for b in bboxes) / len(bboxes))
        y2 = int(sum(b[3] for b in bboxes) / len(bboxes))
        
        return [x1, y1, x2, y2]


class OCRBuffer:
    """Multi-frame OCR buffer for majority voting"""
    
    def __init__(self, min_readings: int = 3, max_readings: int = 5):
        self.min_readings = min_readings
        self.max_readings = max_readings
        self.buffers = {}  # track_id -> [(text, confidence), ...]
    
    def add_reading(self, track_id: int, text: str, confidence: float) -> Optional[str]:
        """
        Add OCR reading and return confirmed plate if majority reached
        
        Returns confirmed plate text or None
        """
        if not text:
            return None
        
        if track_id not in self.buffers:
            self.buffers[track_id] = []
        
        buffer = self.buffers[track_id]
        buffer.append((text, confidence))
        
        # Keep only recent readings
        if len(buffer) > self.max_readings:
            buffer.pop(0)
        
        # Check for majority
        if len(buffer) >= self.min_readings:
            return self._get_majority(buffer)
        
        return None
    
    def _get_majority(self, buffer: List[Tuple[str, float]]) -> Optional[str]:
        """Get majority vote from buffer"""
        texts = [t for t, c in buffer if c > 0.4]
        
        if not texts:
            return None
        
        # Count occurrences
        counter = Counter(texts)
        most_common = counter.most_common(1)
        
        if most_common:
            text, count = most_common[0]
            # Require majority (more than half)
            if count >= len(buffer) / 2:
                return text
        
        return None
    
    def clear_track(self, track_id: int):
        """Clear buffer for track"""
        if track_id in self.buffers:
            del self.buffers[track_id]


class ProfessionalLPREngine:
    """
    Professional License Plate Recognition Engine
    
    Architecture:
    1. OpenVINO detects plate bounding boxes
    2. Tracker checks stability (IoU >= 60% for 2-3 frames)
    3. OCR runs ONLY on stable plate crops (min 400ms interval)
    4. Multi-frame voting confirms final result
    5. Cooldown prevents duplicate events
    """
    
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
        self.detector = OpenVINODetector()
        self.ocr = PlateOCR()
        # Daha hızlı tespit için parametreleri gevşettim
        self.tracker = PlateTracker(stability_frames=2, iou_threshold=0.5)
        self.ocr_buffer = OCRBuffer(min_readings=2, max_readings=4)
        
        # Timing controls - daha hızlı okuma
        self.ocr_interval = 0.3  # 300ms minimum between OCR calls
        self.cooldown_time = 8.0  # 8 seconds cooldown for same plate
        
        # State tracking
        self.last_ocr_time = {}  # track_id -> timestamp
        self.confirmed_plates = {}  # plate_text -> timestamp
        self.detection_states = {}  # track_id -> state
        
        # Load model
        self.detector.load_model()
    
    def process_frame(self, frame: np.ndarray) -> Dict:
        """
        Process a single frame
        
        Returns:
            {
                'detections': [...],  # Yellow boxes - detected but not confirmed
                'confirmed': [...],   # Green boxes - confirmed plates
                'states': {...}       # Detection states for dashboard
            }
        """
        current_time = time.time()
        result = {
            'detections': [],
            'confirmed': [],
            'states': {
                'detection_active': False,
                'ocr_active': False,
                'plates_detected': 0,
                'plates_confirmed': 0
            }
        }
        
        # Step 1: OpenVINO Detection
        raw_detections = self.detector.detect(frame, conf_threshold=0.5)
        result['states']['plates_detected'] = len(raw_detections)
        result['states']['detection_active'] = len(raw_detections) > 0
        
        if not raw_detections:
            return result
        
        # Step 2: Stability Check via Tracker
        stable_detections = self.tracker.update(raw_detections, current_time)
        
        # Add all detections as yellow boxes
        for det in raw_detections:
            is_stable = any(
                self._iou(det['bbox'], sd['bbox']) > 0.5 
                for sd in stable_detections
            )
            result['detections'].append({
                'bbox': det['bbox'],
                'confidence': det['confidence'],
                'stable': is_stable,
                'state': 'stable' if is_stable else 'detecting'
            })
        
        # Step 3: OCR on stable detections only
        for det in stable_detections:
            track_id = det.get('track_id', id(det))
            
            # Check OCR interval
            last_ocr = self.last_ocr_time.get(track_id, 0)
            if current_time - last_ocr < self.ocr_interval:
                continue
            
            # Crop plate region
            x1, y1, x2, y2 = det['bbox']
            plate_crop = frame[y1:y2, x1:x2]
            
            if plate_crop.size == 0:
                continue
            
            # Run OCR on crop ONLY
            result['states']['ocr_active'] = True
            plate_text, confidence = self.ocr.read_plate_crop(plate_crop)
            self.last_ocr_time[track_id] = current_time
            
            if plate_text and len(plate_text) >= 7:
                # Add to voting buffer
                confirmed_text = self.ocr_buffer.add_reading(track_id, plate_text, confidence)
                
                if confirmed_text:
                    # Check cooldown
                    last_confirmed = self.confirmed_plates.get(confirmed_text, 0)
                    if current_time - last_confirmed >= self.cooldown_time:
                        # New confirmed plate!
                        self.confirmed_plates[confirmed_text] = current_time
                        result['confirmed'].append({
                            'bbox': det['bbox'],
                            'plate': confirmed_text,
                            'confidence': confidence,
                            'timestamp': current_time
                        })
                        result['states']['plates_confirmed'] += 1
                        
                        # Log to terminal
                        print(f"\n{'='*60}")
                        print(f"🚗 PLAKA ONAYLANDI (Majority Vote)")
                        print(f"   Plaka: {confirmed_text}")
                        print(f"   Güven: {confidence:.1%}")
                        print(f"   Zaman: {time.strftime('%H:%M:%S')}")
                        print(f"{'='*60}\n")
                        
                        # Clear buffer for this track
                        self.ocr_buffer.clear_track(track_id)
        
        return result
    
    def _iou(self, box1: List[int], box2: List[int]) -> float:
        """Calculate IoU"""
        x1 = max(box1[0], box2[0])
        y1 = max(box1[1], box2[1])
        x2 = min(box1[2], box2[2])
        y2 = min(box1[3], box2[3])
        
        inter_area = max(0, x2 - x1) * max(0, y2 - y1)
        box1_area = (box1[2] - box1[0]) * (box1[3] - box1[1])
        box2_area = (box2[2] - box2[0]) * (box2[3] - box2[1])
        
        union_area = box1_area + box2_area - inter_area
        return inter_area / union_area if union_area > 0 else 0
    
    def get_status(self) -> Dict:
        """Get engine status"""
        return {
            'openvino_loaded': self.detector.loaded,
            'ocr_ready': self.ocr.ready,
            'ready': self.detector.loaded and self.ocr.ready,
            'active_tracks': len(self.tracker.tracked_plates),
            'confirmed_plates': len(self.confirmed_plates)
        }


# Global instance
_engine = None

def get_lpr_engine() -> ProfessionalLPREngine:
    """Get or create LPR engine instance"""
    global _engine
    if _engine is None:
        _engine = ProfessionalLPREngine()
    return _engine
