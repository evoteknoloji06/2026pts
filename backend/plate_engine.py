"""
PlateGate Detection Engine
OpenVINO based license plate detection + PaddleOCR for text recognition
Optimized for Turkish plates
"""

import cv2
import numpy as np
import logging
import threading
import time
import re
from pathlib import Path
from typing import Optional, Tuple, List, Dict, Any

logger = logging.getLogger(__name__)

# Turkish plate regex patterns
TURKISH_PLATE_PATTERNS = [
    re.compile(r'^([0-8][0-9]|0[1-9]|[1-7][0-9]|8[01])\s*([A-Z]{1,3})\s*(\d{2,4})$'),
    re.compile(r'^([0-8][0-9])\s*([A-Z]{1,3})\s*(\d{2,4})\s*([A-Z]{0,2})$'),
]


class OpenVINODetector:
    """OpenVINO based plate detector"""
    
    def __init__(self, model_path: str = None):
        self.model_path = model_path or str(Path(__file__).parent / "models")
        self.net = None
        self.input_layer = None
        self.output_layer = None
        self.loaded = False
        self._lock = threading.Lock()
        
    def load_model(self) -> bool:
        """Load OpenVINO model"""
        with self._lock:
            if self.loaded:
                return True
            
            try:
                from openvino.runtime import Core
                
                xml_path = Path(self.model_path) / "license_plate_detector.xml"
                bin_path = Path(self.model_path) / "license_plate_detector.bin"
                
                if not xml_path.exists() or not bin_path.exists():
                    logger.warning(f"OpenVINO model files not found at {self.model_path}")
                    return False
                
                # Initialize OpenVINO
                ie = Core()
                model = ie.read_model(str(xml_path), str(bin_path))
                self.net = ie.compile_model(model, "CPU")
                
                self.input_layer = self.net.input(0)
                self.output_layer = self.net.output(0)
                
                self.loaded = True
                logger.info("OpenVINO plate detector loaded successfully")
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
            # Format: [x_center, y_center, width, height, conf]
            output = result[0].T  # Shape: [8400, 5]
            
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
                    
                    if x2 > x1 and y2 > y1:
                        detections.append({
                            'bbox': [x1, y1, x2, y2],
                            'confidence': confidence
                        })
            
            # Sort by confidence and apply NMS manually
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
            import traceback
            logger.error(traceback.format_exc())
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
    
    def crop_plate(self, image: np.ndarray, bbox: List[int], padding: int = 5) -> np.ndarray:
        """Crop plate region from image with padding"""
        x1, y1, x2, y2 = bbox
        h, w = image.shape[:2]
        
        # Add padding
        x1 = max(0, x1 - padding)
        y1 = max(0, y1 - padding)
        x2 = min(w, x2 + padding)
        y2 = min(h, y2 + padding)
        
        return image[y1:y2, x1:x2].copy()


class PaddleOCREngine:
    """PaddleOCR based text recognition"""
    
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
        self.ocr = None
        self.ready = False
        self._init_ocr()
    
    def _init_ocr(self):
        """Initialize PaddleOCR"""
        try:
            from paddleocr import PaddleOCR
            
            # Initialize with English (works well for plates)
            # PaddleOCR v3.x uses different parameter names
            self.ocr = PaddleOCR(
                lang='en',
                show_log=False,
                use_doc_orientation_classify=False,
                use_doc_unwarping=False,
                use_textline_orientation=True,
            )
            self.ready = True
            logger.info("PaddleOCR initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize PaddleOCR: {e}")
            import traceback
            logger.error(traceback.format_exc())
            self.ready = False
    
    def read_text(self, image: np.ndarray) -> Tuple[str, float]:
        """
        Read text from plate image
        Returns (text, confidence)
        """
        if not self.ready or self.ocr is None:
            return "", 0.0
        
        try:
            # Run OCR
            result = self.ocr.predict(image)
            
            if not result or len(result) == 0:
                return "", 0.0
            
            # Parse PaddleOCR v3.x result format
            # Result is list of dicts with 'rec_texts', 'rec_scores', etc.
            texts = []
            confidences = []
            
            for item in result:
                if isinstance(item, dict):
                    rec_texts = item.get('rec_texts', [])
                    rec_scores = item.get('rec_scores', [])
                    for txt, score in zip(rec_texts, rec_scores):
                        if txt and score > 0.5:
                            texts.append(txt)
                            confidences.append(score)
            
            if not texts:
                return "", 0.0
            
            combined_text = " ".join(texts)
            avg_confidence = sum(confidences) / len(confidences)
            
            return combined_text, avg_confidence
            
        except Exception as e:
            logger.error(f"OCR error: {e}")
            import traceback
            logger.error(traceback.format_exc())
            return "", 0.0


class PlateProcessor:
    """Plate text processing and validation"""
    
    # Common OCR mistakes for plate characters
    CHAR_CORRECTIONS = {
        'O': '0', 'Q': '0', 'D': '0',
        'I': '1', 'L': '1', '|': '1',
        'Z': '2',
        'S': '5',
        'G': '6',
        'T': '7',
        'B': '8',
    }
    
    # Turkish city codes (01-81)
    VALID_CITY_CODES = set(str(i).zfill(2) for i in range(1, 82))
    
    @staticmethod
    def normalize(text: str) -> str:
        """Normalize plate text"""
        # Remove all non-alphanumeric
        text = re.sub(r'[^A-Z0-9]', '', text.upper())
        return text
    
    @staticmethod
    def correct_ocr_errors(text: str) -> str:
        """Fix common OCR errors in plate text"""
        if len(text) < 2:
            return text
        
        result = list(text)
        
        # First 2 chars should be digits (city code)
        for i in range(min(2, len(result))):
            if result[i] in PlateProcessor.CHAR_CORRECTIONS:
                result[i] = PlateProcessor.CHAR_CORRECTIONS[result[i]]
        
        # Last chars should be digits
        for i in range(len(result) - 1, max(len(result) - 5, 1), -1):
            if result[i] in PlateProcessor.CHAR_CORRECTIONS:
                result[i] = PlateProcessor.CHAR_CORRECTIONS[result[i]]
        
        return ''.join(result)
    
    @staticmethod
    def format_plate(text: str) -> str:
        """Format plate to standard Turkish format"""
        text = PlateProcessor.normalize(text)
        text = PlateProcessor.correct_ocr_errors(text)
        
        # Try to extract components
        if len(text) >= 6:
            city_code = text[:2]
            
            # Find where letters end and numbers begin
            rest = text[2:]
            letters = ""
            numbers = ""
            suffix = ""
            
            in_letters = True
            for char in rest:
                if in_letters:
                    if char.isalpha():
                        letters += char
                    else:
                        in_letters = False
                        numbers += char
                else:
                    if char.isdigit():
                        numbers += char
                    else:
                        suffix += char
            
            # Format with spaces
            if letters and numbers:
                formatted = f"{city_code} {letters} {numbers}"
                if suffix:
                    formatted += f" {suffix}"
                return formatted.strip()
        
        return text
    
    @staticmethod
    def validate(text: str) -> Tuple[bool, float]:
        """
        Validate Turkish plate format
        Returns (is_valid, confidence)
        """
        normalized = PlateProcessor.normalize(text)
        
        if len(normalized) < 6:
            return False, 0.0
        
        # Check city code
        city_code = normalized[:2]
        if city_code not in PlateProcessor.VALID_CITY_CODES:
            return False, 0.0
        
        # Check pattern
        for pattern in TURKISH_PLATE_PATTERNS:
            if pattern.match(normalized):
                return True, 0.95
        
        # Partial validation
        if normalized[:2].isdigit() and len(normalized) >= 7:
            return True, 0.7
        
        return False, 0.3


class PlateRecognitionEngine:
    """Main plate recognition engine combining detection and OCR"""
    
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
        self.ocr = PaddleOCREngine()
        self.processor = PlateProcessor()
        self.use_openvino = False
        
        # Try to load OpenVINO model
        self.use_openvino = self.detector.load_model()
    
    def preprocess_plate_image(self, image: np.ndarray) -> np.ndarray:
        """Preprocess plate image for better OCR"""
        # Convert to grayscale if color
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
        
        # Resize if too small
        h, w = gray.shape[:2]
        if w < 200:
            scale = 200 / w
            gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        # Apply CLAHE for better contrast
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        
        # Denoise
        denoised = cv2.fastNlMeansDenoising(enhanced, h=10)
        
        # Sharpen
        kernel = np.array([[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]])
        sharpened = cv2.filter2D(denoised, -1, kernel)
        
        # Convert back to BGR for PaddleOCR
        return cv2.cvtColor(sharpened, cv2.COLOR_GRAY2BGR)
    
    def detect_and_read(self, image: np.ndarray) -> List[Dict]:
        """
        Detect and read all plates in image
        Returns list of {plate, confidence, bbox}
        """
        results = []
        
        if self.use_openvino:
            # Use OpenVINO for detection
            detections = self.detector.detect(image)
            
            for det in detections:
                bbox = det['bbox']
                plate_img = self.detector.crop_plate(image, bbox)
                
                # Preprocess
                processed = self.preprocess_plate_image(plate_img)
                
                # OCR
                text, ocr_conf = self.ocr.read_text(processed)
                
                if text:
                    # Process and validate
                    formatted = self.processor.format_plate(text)
                    is_valid, val_conf = self.processor.validate(formatted)
                    
                    if is_valid:
                        final_conf = det['confidence'] * ocr_conf * val_conf
                        results.append({
                            'plate': formatted.replace(" ", ""),
                            'plate_formatted': formatted,
                            'confidence': final_conf,
                            'bbox': bbox,
                            'detection_confidence': det['confidence'],
                            'ocr_confidence': ocr_conf
                        })
        else:
            # Fallback: Use PaddleOCR detection
            text, conf = self.ocr.read_text(image)
            
            if text:
                formatted = self.processor.format_plate(text)
                is_valid, val_conf = self.processor.validate(formatted)
                
                if is_valid:
                    results.append({
                        'plate': formatted.replace(" ", ""),
                        'plate_formatted': formatted,
                        'confidence': conf * val_conf,
                        'bbox': None,
                        'detection_confidence': 0,
                        'ocr_confidence': conf
                    })
        
        # Sort by confidence
        results.sort(key=lambda x: x['confidence'], reverse=True)
        return results
    
    def read_from_bytes(self, image_bytes: bytes) -> List[Dict]:
        """Read plates from image bytes"""
        try:
            nparr = np.frombuffer(image_bytes, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if image is None:
                return []
            return self.detect_and_read(image)
        except Exception as e:
            logger.error(f"Error reading image bytes: {e}")
            return []
    
    def read_from_file(self, filepath: str) -> List[Dict]:
        """Read plates from image file"""
        try:
            image = cv2.imread(filepath)
            if image is None:
                return []
            return self.detect_and_read(image)
        except Exception as e:
            logger.error(f"Error reading image file: {e}")
            return []
    
    def get_status(self) -> Dict:
        """Get engine status"""
        return {
            'openvino_available': self.use_openvino,
            'paddleocr_available': self.ocr.ready,
            'ready': self.ocr.ready
        }


# Singleton getter
_engine = None

def get_plate_engine() -> PlateRecognitionEngine:
    """Get plate recognition engine singleton"""
    global _engine
    if _engine is None:
        _engine = PlateRecognitionEngine()
    return _engine
