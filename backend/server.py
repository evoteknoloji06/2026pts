from fastapi import FastAPI, APIRouter, HTTPException, Query, UploadFile, File
from fastapi.responses import JSONResponse, StreamingResponse, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
import sqlite3
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import psutil
import json
import httpx
import asyncio
from contextlib import asynccontextmanager
import io
import csv
import base64
import threading

# Plate engine imports
try:
    from plate_engine import get_lpr_engine, ProfessionalLPREngine
    from stream_processor import get_stream_manager, StreamManager, PlateDetection
    ENGINE_AVAILABLE = True
    logging.info("LPR Engine and Stream Manager loaded successfully")
except ImportError as e:
    logging.warning(f"Plate engine not available: {e}")
    ENGINE_AVAILABLE = False

# Alias for backward compatibility
def get_plate_engine():
    return get_lpr_engine()

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# SQLite Database setup
DB_PATH = ROOT_DIR / "plategate.db"

def get_db():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    # Sites table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS sites (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            address TEXT,
            description TEXT,
            welcome_message TEXT DEFAULT 'Hosgeldiniz',
            goodbye_message TEXT DEFAULT 'Gule Gule',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    ''')
    
    # Blocks table (new)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS blocks (
            id TEXT PRIMARY KEY,
            site_id TEXT NOT NULL,
            name TEXT NOT NULL,
            apartment_count INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
        )
    ''')
    
    # Apartments table (new)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS apartments (
            id TEXT PRIMARY KEY,
            block_id TEXT NOT NULL,
            number TEXT NOT NULL,
            quota INTEGER DEFAULT 4,
            current_inside INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE
        )
    ''')
    
    # Gates table (updated - removed site_id)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS gates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            ip_address TEXT NOT NULL,
            open_command TEXT NOT NULL,
            close_command TEXT,
            close_enabled INTEGER DEFAULT 0,
            http_method TEXT DEFAULT 'GET',
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    ''')
    
    # Cameras table (updated)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS cameras (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            gate_id TEXT,
            stream_type TEXT NOT NULL DEFAULT 'rtsp',
            stream_url TEXT,
            webcam_id TEXT,
            rtsp_username TEXT,
            rtsp_password TEXT,
            camera_type TEXT DEFAULT 'entry',
            is_active INTEGER DEFAULT 1,
            position INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (gate_id) REFERENCES gates(id)
        )
    ''')
    
    # Plates table (updated)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS plates (
            id TEXT PRIMARY KEY,
            plate_numbers TEXT NOT NULL,
            owner_name TEXT,
            owner_surname TEXT,
            apartment_id TEXT,
            status TEXT NOT NULL DEFAULT 'allowed',
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        )
    ''')
    
    # Logs table (updated)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS logs (
            id TEXT PRIMARY KEY,
            plate_number TEXT NOT NULL,
            owner_name TEXT,
            owner_surname TEXT,
            apartment_number TEXT,
            block_name TEXT,
            site_name TEXT,
            camera_id TEXT,
            camera_name TEXT,
            gate_id TEXT,
            gate_name TEXT,
            action TEXT NOT NULL,
            status TEXT NOT NULL,
            direction TEXT DEFAULT 'entry',
            confidence REAL,
            image_url TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (camera_id) REFERENCES cameras(id),
            FOREIGN KEY (gate_id) REFERENCES gates(id)
        )
    ''')
    
    # Settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    # Insert default settings
    default_settings = [
        ('quota_enabled', 'false'),
        ('default_quota', '4'),
        ('welcome_message', 'Hosgeldiniz'),
        ('goodbye_message', 'Gule Gule'),
        ('site_name', 'PlateGate'),
        ('language', 'tr'),
    ]
    for key, value in default_settings:
        cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (key, value))
    
    conn.commit()
    conn.close()

# Background detection worker
detection_worker_running = False
detection_worker_thread = None

def process_plate_detection(detection):
    """Process a confirmed plate detection - check plate and trigger gate"""
    import requests
    import os
    
    try:
        # Get backend URL from env or use localhost
        backend_url = os.environ.get('BACKEND_URL', 'http://localhost:8001')
        
        # Call check-plate API
        response = requests.post(
            f"{backend_url}/api/check-plate",
            params={
                'plate_number': detection.plate_number,
                'camera_id': detection.camera_id,
                'confidence': detection.confidence
            },
            timeout=5
        )
        
        if response.status_code == 200:
            result = response.json()
            logger.info(f"Plate checked: {detection.plate_number} -> {result['status']}")
            
            # If allowed, trigger gate
            if result['status'] == 'allowed' and result.get('gate_id'):
                try:
                    gate_response = requests.post(
                        f"{backend_url}/api/gates/{result['gate_id']}/trigger",
                        params={'action': 'open'},
                        timeout=5
                    )
                    logger.info(f"Gate triggered for {detection.plate_number}")
                except Exception as e:
                    logger.error(f"Gate trigger failed: {e}")
            
            return result
    except Exception as e:
        logger.error(f"Plate detection processing failed: {e}")
    
    return None

def detection_worker():
    """Background worker that processes plate detections"""
    global detection_worker_running
    
    if not ENGINE_AVAILABLE:
        return
    
    logger.info("Detection worker started")
    manager = get_stream_manager()
    
    while detection_worker_running:
        try:
            detection = manager.get_detection(timeout=0.5)
            if detection:
                logger.info(f"Processing detection: {detection.plate_number}")
                process_plate_detection(detection)
        except Exception as e:
            logger.error(f"Detection worker error: {e}")
            time.sleep(1)
    
    logger.info("Detection worker stopped")

@asynccontextmanager
async def lifespan(app: FastAPI):
    global detection_worker_running, detection_worker_thread
    
    init_db()
    
    # Start detection worker
    if ENGINE_AVAILABLE:
        detection_worker_running = True
        detection_worker_thread = threading.Thread(target=detection_worker, daemon=True)
        detection_worker_thread.start()
        logger.info("Detection worker thread started")
    
    yield
    
    # Stop detection worker
    detection_worker_running = False
    if detection_worker_thread:
        detection_worker_thread.join(timeout=2)

app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")

# Pydantic Models
class SiteCreate(BaseModel):
    name: str
    address: Optional[str] = None
    description: Optional[str] = None
    welcome_message: Optional[str] = "Hosgeldiniz"
    goodbye_message: Optional[str] = "Gule Gule"

class SiteUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    welcome_message: Optional[str] = None
    goodbye_message: Optional[str] = None

class BlockCreate(BaseModel):
    site_id: str
    name: str
    apartment_count: int = 0

class BlockUpdate(BaseModel):
    name: Optional[str] = None
    apartment_count: Optional[int] = None

class ApartmentCreate(BaseModel):
    block_id: str
    number: str
    quota: int = 4

class ApartmentUpdate(BaseModel):
    number: Optional[str] = None
    quota: Optional[int] = None

class CameraCreate(BaseModel):
    name: str
    gate_id: Optional[str] = None
    stream_type: str = "rtsp"
    stream_url: Optional[str] = None
    webcam_id: Optional[str] = None
    rtsp_username: Optional[str] = None
    rtsp_password: Optional[str] = None
    camera_type: str = "entry"
    position: int = 0

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    gate_id: Optional[str] = None
    stream_type: Optional[str] = None
    stream_url: Optional[str] = None
    webcam_id: Optional[str] = None
    rtsp_username: Optional[str] = None
    rtsp_password: Optional[str] = None
    camera_type: Optional[str] = None
    is_active: Optional[bool] = None
    position: Optional[int] = None

class PlateCreate(BaseModel):
    plate_numbers: List[str]
    owner_name: Optional[str] = None
    owner_surname: Optional[str] = None
    apartment_id: Optional[str] = None
    status: str = "allowed"

class PlateUpdate(BaseModel):
    plate_numbers: Optional[List[str]] = None
    owner_name: Optional[str] = None
    owner_surname: Optional[str] = None
    apartment_id: Optional[str] = None
    status: Optional[str] = None
    is_active: Optional[bool] = None

class GateCreate(BaseModel):
    name: str
    ip_address: str
    open_command: str
    close_command: Optional[str] = None
    close_enabled: bool = False
    http_method: str = "GET"

class GateUpdate(BaseModel):
    name: Optional[str] = None
    ip_address: Optional[str] = None
    open_command: Optional[str] = None
    close_command: Optional[str] = None
    close_enabled: Optional[bool] = None
    http_method: Optional[str] = None
    is_active: Optional[bool] = None

class LogCreate(BaseModel):
    plate_number: str
    camera_id: Optional[str] = None
    gate_id: Optional[str] = None
    action: str
    status: str
    direction: str = "entry"
    confidence: Optional[float] = None
    image_url: Optional[str] = None

class SystemStatus(BaseModel):
    cpu_percent: float
    memory_percent: float
    memory_used_gb: float
    memory_total_gb: float
    disk_percent: float
    active_cameras: int
    total_cameras: int
    today_logs: int
    gpu_available: bool

# Helper functions
def row_to_dict(row):
    if row is None:
        return None
    return dict(row)

def get_current_time():
    return datetime.now(timezone.utc).isoformat()

# Sites API
@api_router.get("/sites")
async def get_sites():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sites ORDER BY created_at DESC")
    sites = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return sites

@api_router.post("/sites")
async def create_site(site: SiteCreate):
    conn = get_db()
    cursor = conn.cursor()
    site_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        "INSERT INTO sites (id, name, address, description, welcome_message, goodbye_message, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (site_id, site.name, site.address, site.description, site.welcome_message, site.goodbye_message, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM sites WHERE id = ?", (site_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

@api_router.put("/sites/{site_id}")
async def update_site(site_id: str, site: SiteUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in site.model_dump(exclude_unset=True).items():
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(site_id)
        cursor.execute(f"UPDATE sites SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM sites WHERE id = ?", (site_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Site not found")
    return result

@api_router.delete("/sites/{site_id}")
async def delete_site(site_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM sites WHERE id = ?", (site_id,))
    conn.commit()
    conn.close()
    return {"message": "Site deleted"}

# Blocks API
@api_router.get("/blocks")
async def get_blocks(site_id: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    if site_id:
        cursor.execute("SELECT b.*, s.name as site_name FROM blocks b LEFT JOIN sites s ON b.site_id = s.id WHERE b.site_id = ? ORDER BY b.name", (site_id,))
    else:
        cursor.execute("SELECT b.*, s.name as site_name FROM blocks b LEFT JOIN sites s ON b.site_id = s.id ORDER BY s.name, b.name")
    blocks = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return blocks

@api_router.post("/blocks")
async def create_block(block: BlockCreate):
    conn = get_db()
    cursor = conn.cursor()
    block_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        "INSERT INTO blocks (id, site_id, name, apartment_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        (block_id, block.site_id, block.name, block.apartment_count, now, now)
    )
    # Auto-create apartments
    for i in range(1, block.apartment_count + 1):
        apt_id = str(uuid.uuid4())
        cursor.execute(
            "INSERT INTO apartments (id, block_id, number, quota, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (apt_id, block_id, str(i), 4, now, now)
        )
    conn.commit()
    cursor.execute("SELECT b.*, s.name as site_name FROM blocks b LEFT JOIN sites s ON b.site_id = s.id WHERE b.id = ?", (block_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

@api_router.put("/blocks/{block_id}")
async def update_block(block_id: str, block: BlockUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in block.model_dump(exclude_unset=True).items():
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(block_id)
        cursor.execute(f"UPDATE blocks SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM blocks WHERE id = ?", (block_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

@api_router.delete("/blocks/{block_id}")
async def delete_block(block_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM apartments WHERE block_id = ?", (block_id,))
    cursor.execute("DELETE FROM blocks WHERE id = ?", (block_id,))
    conn.commit()
    conn.close()
    return {"message": "Block deleted"}

# Apartments API
@api_router.get("/apartments")
async def get_apartments(block_id: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    if block_id:
        cursor.execute("""
            SELECT a.*, b.name as block_name, s.name as site_name 
            FROM apartments a 
            LEFT JOIN blocks b ON a.block_id = b.id 
            LEFT JOIN sites s ON b.site_id = s.id 
            WHERE a.block_id = ? 
            ORDER BY CAST(a.number AS INTEGER)
        """, (block_id,))
    else:
        cursor.execute("""
            SELECT a.*, b.name as block_name, s.name as site_name 
            FROM apartments a 
            LEFT JOIN blocks b ON a.block_id = b.id 
            LEFT JOIN sites s ON b.site_id = s.id 
            ORDER BY s.name, b.name, CAST(a.number AS INTEGER)
        """)
    apartments = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return apartments

@api_router.put("/apartments/{apt_id}")
async def update_apartment(apt_id: str, apt: ApartmentUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in apt.model_dump(exclude_unset=True).items():
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(apt_id)
        cursor.execute(f"UPDATE apartments SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM apartments WHERE id = ?", (apt_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

# Cameras API
@api_router.get("/cameras")
async def get_cameras():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT c.*, g.name as gate_name 
        FROM cameras c 
        LEFT JOIN gates g ON c.gate_id = g.id 
        ORDER BY c.position ASC
    """)
    cameras = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for cam in cameras:
        cam['is_active'] = bool(cam['is_active'])
    return cameras

@api_router.get("/cameras/{camera_id}")
async def get_camera(camera_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Camera not found")
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.post("/cameras")
async def create_camera(camera: CameraCreate):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM cameras")
    count = cursor.fetchone()[0]
    if count >= 4:
        conn.close()
        raise HTTPException(status_code=400, detail="Maximum 4 cameras allowed")
    
    camera_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        """INSERT INTO cameras (id, name, gate_id, stream_type, stream_url, webcam_id, rtsp_username, rtsp_password, camera_type, is_active, position, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (camera_id, camera.name, camera.gate_id, camera.stream_type, camera.stream_url, camera.webcam_id, camera.rtsp_username, camera.rtsp_password, camera.camera_type, 1, camera.position, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.put("/cameras/{camera_id}")
async def update_camera(camera_id: str, camera: CameraUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in camera.model_dump(exclude_unset=True).items():
        if field == 'is_active':
            value = 1 if value else 0
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(camera_id)
        cursor.execute(f"UPDATE cameras SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Camera not found")
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.delete("/cameras/{camera_id}")
async def delete_camera(camera_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM cameras WHERE id = ?", (camera_id,))
    conn.commit()
    conn.close()
    return {"message": "Camera deleted"}

# Plates API
@api_router.get("/plates")
async def get_plates(status: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    query = """
        SELECT p.*, a.number as apartment_number, b.name as block_name, s.name as site_name
        FROM plates p
        LEFT JOIN apartments a ON p.apartment_id = a.id
        LEFT JOIN blocks b ON a.block_id = b.id
        LEFT JOIN sites s ON b.site_id = s.id
        WHERE 1=1
    """
    params = []
    if status:
        query += " AND p.status = ?"
        params.append(status)
    query += " ORDER BY p.created_at DESC"
    cursor.execute(query, params)
    plates = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for plate in plates:
        plate['is_active'] = bool(plate['is_active'])
        plate['plate_numbers'] = json.loads(plate['plate_numbers']) if plate['plate_numbers'] else []
    return plates

@api_router.post("/plates")
async def create_plate(plate: PlateCreate):
    conn = get_db()
    cursor = conn.cursor()
    plate_id = str(uuid.uuid4())
    now = get_current_time()
    plate_numbers_json = json.dumps([p.upper().replace(" ", "").replace("-", "") for p in plate.plate_numbers])
    cursor.execute(
        """INSERT INTO plates (id, plate_numbers, owner_name, owner_surname, apartment_id, status, is_active, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (plate_id, plate_numbers_json, plate.owner_name, plate.owner_surname, plate.apartment_id, plate.status, 1, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM plates WHERE id = ?", (plate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    result['plate_numbers'] = json.loads(result['plate_numbers'])
    return result

@api_router.put("/plates/{plate_id}")
async def update_plate(plate_id: str, plate: PlateUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in plate.model_dump(exclude_unset=True).items():
        if field == 'is_active':
            value = 1 if value else 0
        if field == 'plate_numbers' and value:
            value = json.dumps([p.upper().replace(" ", "").replace("-", "") for p in value])
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(plate_id)
        cursor.execute(f"UPDATE plates SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM plates WHERE id = ?", (plate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Plate not found")
    result['is_active'] = bool(result['is_active'])
    result['plate_numbers'] = json.loads(result['plate_numbers'])
    return result

@api_router.delete("/plates/{plate_id}")
async def delete_plate(plate_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM plates WHERE id = ?", (plate_id,))
    conn.commit()
    conn.close()
    return {"message": "Plate deleted"}

# Gates API
@api_router.get("/gates")
async def get_gates():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM gates ORDER BY created_at DESC")
    gates = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for gate in gates:
        gate['is_active'] = bool(gate['is_active'])
        gate['close_enabled'] = bool(gate['close_enabled'])
    return gates

@api_router.post("/gates")
async def create_gate(gate: GateCreate):
    conn = get_db()
    cursor = conn.cursor()
    gate_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        """INSERT INTO gates (id, name, ip_address, open_command, close_command, close_enabled, http_method, is_active, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (gate_id, gate.name, gate.ip_address, gate.open_command, gate.close_command, 1 if gate.close_enabled else 0, gate.http_method, 1, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM gates WHERE id = ?", (gate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    result['close_enabled'] = bool(result['close_enabled'])
    return result

@api_router.put("/gates/{gate_id}")
async def update_gate(gate_id: str, gate: GateUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in gate.model_dump(exclude_unset=True).items():
        if field in ['is_active', 'close_enabled']:
            value = 1 if value else 0
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(gate_id)
        cursor.execute(f"UPDATE gates SET {', '.join(updates)} WHERE id = ?", values)
        conn.commit()
    cursor.execute("SELECT * FROM gates WHERE id = ?", (gate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Gate not found")
    result['is_active'] = bool(result['is_active'])
    result['close_enabled'] = bool(result['close_enabled'])
    return result

@api_router.delete("/gates/{gate_id}")
async def delete_gate(gate_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM gates WHERE id = ?", (gate_id,))
    conn.commit()
    conn.close()
    return {"message": "Gate deleted"}

@api_router.post("/gates/{gate_id}/trigger")
async def trigger_gate(gate_id: str, action: str = "open"):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM gates WHERE id = ?", (gate_id,))
    gate = row_to_dict(cursor.fetchone())
    conn.close()
    if not gate:
        raise HTTPException(status_code=404, detail="Gate not found")
    
    command = gate['open_command'] if action == "open" else gate.get('close_command', gate['open_command'])
    url = f"http://{gate['ip_address']}/{command}"
    
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            if gate['http_method'].upper() == 'POST':
                response = await client.post(url)
            else:
                response = await client.get(url)
        return {"success": True, "status_code": response.status_code, "message": f"Gate {action} command sent"}
    except Exception as e:
        return {"success": False, "error": str(e)}

# Logs API
@api_router.get("/logs")
async def get_logs(
    limit: int = Query(default=50, le=500),
    offset: int = 0,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    status: Optional[str] = None,
    direction: Optional[str] = None
):
    conn = get_db()
    cursor = conn.cursor()
    query = "SELECT * FROM logs WHERE 1=1"
    params = []
    if date_from:
        query += " AND created_at >= ?"
        params.append(date_from)
    if date_to:
        query += " AND created_at <= ?"
        params.append(date_to)
    if status:
        query += " AND status = ?"
        params.append(status)
    if direction:
        query += " AND direction = ?"
        params.append(direction)
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])
    cursor.execute(query, params)
    logs = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return logs

@api_router.post("/logs")
async def create_log(log: LogCreate):
    conn = get_db()
    cursor = conn.cursor()
    log_id = str(uuid.uuid4())
    now = get_current_time()
    
    # Get plate info
    normalized_plate = log.plate_number.upper().replace(" ", "").replace("-", "")
    cursor.execute("SELECT * FROM plates WHERE plate_numbers LIKE ?", (f'%{normalized_plate}%',))
    plate_row = cursor.fetchone()
    plate = row_to_dict(plate_row) if plate_row else None
    
    owner_name = None
    owner_surname = None
    apartment_number = None
    block_name = None
    site_name = None
    
    if plate:
        owner_name = plate.get('owner_name')
        owner_surname = plate.get('owner_surname')
        if plate.get('apartment_id'):
            cursor.execute("""
                SELECT a.number, b.name as block_name, s.name as site_name
                FROM apartments a
                LEFT JOIN blocks b ON a.block_id = b.id
                LEFT JOIN sites s ON b.site_id = s.id
                WHERE a.id = ?
            """, (plate['apartment_id'],))
            apt = cursor.fetchone()
            if apt:
                apartment_number = apt[0]
                block_name = apt[1]
                site_name = apt[2]
    
    # Get camera/gate names
    camera_name = None
    gate_name = None
    if log.camera_id:
        cursor.execute("SELECT name FROM cameras WHERE id = ?", (log.camera_id,))
        cam = cursor.fetchone()
        if cam:
            camera_name = cam[0]
    if log.gate_id:
        cursor.execute("SELECT name FROM gates WHERE id = ?", (log.gate_id,))
        g = cursor.fetchone()
        if g:
            gate_name = g[0]
    
    cursor.execute(
        """INSERT INTO logs (id, plate_number, owner_name, owner_surname, apartment_number, block_name, site_name, camera_id, camera_name, gate_id, gate_name, action, status, direction, confidence, image_url, created_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (log_id, normalized_plate, owner_name, owner_surname, apartment_number, block_name, site_name, log.camera_id, camera_name, log.gate_id, gate_name, log.action, log.status, log.direction, log.confidence, log.image_url, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM logs WHERE id = ?", (log_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

@api_router.get("/logs/latest")
async def get_latest_log():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM logs ORDER BY created_at DESC LIMIT 1")
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

# System Status API
@api_router.get("/system/status", response_model=SystemStatus)
async def get_system_status():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) FROM cameras WHERE is_active = 1")
    active_cameras = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM cameras")
    total_cameras = cursor.fetchone()[0]
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    cursor.execute("SELECT COUNT(*) FROM logs WHERE created_at LIKE ?", (f"{today}%",))
    today_logs = cursor.fetchone()[0]
    conn.close()
    
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    
    gpu_available = False
    try:
        import subprocess
        result = subprocess.run(['nvidia-smi'], capture_output=True, timeout=2)
        gpu_available = result.returncode == 0
    except:
        pass
    
    return SystemStatus(
        cpu_percent=psutil.cpu_percent(interval=0.1),
        memory_percent=memory.percent,
        memory_used_gb=round(memory.used / (1024**3), 2),
        memory_total_gb=round(memory.total / (1024**3), 2),
        disk_percent=disk.percent,
        active_cameras=active_cameras,
        total_cameras=total_cameras,
        today_logs=today_logs,
        gpu_available=gpu_available
    )

# Reports API
@api_router.get("/reports/daily")
async def get_daily_report(days: int = 7):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT DATE(created_at) as date, 
               COUNT(*) as total,
               SUM(CASE WHEN status = 'allowed' THEN 1 ELSE 0 END) as allowed,
               SUM(CASE WHEN status = 'denied' THEN 1 ELSE 0 END) as denied,
               SUM(CASE WHEN status = 'guest' THEN 1 ELSE 0 END) as guest
        FROM logs 
        WHERE created_at >= datetime('now', ?)
        GROUP BY DATE(created_at)
        ORDER BY date DESC
    """, (f'-{days} days',))
    results = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return results

@api_router.get("/reports/hourly")
async def get_hourly_report():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT strftime('%H', created_at) as hour, COUNT(*) as count
        FROM logs 
        WHERE DATE(created_at) = DATE('now')
        GROUP BY hour
        ORDER BY hour
    """)
    results = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return results

@api_router.get("/reports/plates")
async def get_plate_report(limit: int = 10):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT plate_number, COUNT(*) as count, 
               MAX(status) as last_status,
               MAX(created_at) as last_seen
        FROM logs 
        GROUP BY plate_number
        ORDER BY count DESC
        LIMIT ?
    """, (limit,))
    results = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return results

# Settings API
@api_router.get("/settings")
async def get_settings():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM settings")
    settings = {row['key']: row['value'] for row in cursor.fetchall()}
    conn.close()
    return settings

@api_router.put("/settings/{key}")
async def update_setting(key: str, value: str = Query(...)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, value))
    conn.commit()
    conn.close()
    return {"key": key, "value": value}

@api_router.put("/settings")
async def update_settings(settings: dict):
    conn = get_db()
    cursor = conn.cursor()
    for key, value in settings.items():
        cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, str(value)))
    conn.commit()
    conn.close()
    return settings

# Check plate API
@api_router.post("/check-plate")
async def check_plate(plate_number: str, camera_id: Optional[str] = None, confidence: float = 0.95, image_url: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    
    normalized_plate = plate_number.upper().replace(" ", "").replace("-", "")
    
    # Check if plate exists
    cursor.execute("SELECT * FROM plates WHERE plate_numbers LIKE ? AND is_active = 1", (f'%{normalized_plate}%',))
    plate_row = cursor.fetchone()
    plate = row_to_dict(plate_row) if plate_row else None
    
    # Get camera info for direction
    direction = "entry"
    gate_id = None
    if camera_id:
        cursor.execute("SELECT camera_type, gate_id FROM cameras WHERE id = ?", (camera_id,))
        cam = cursor.fetchone()
        if cam:
            direction = "exit" if cam[0] == "exit" else "entry"
            gate_id = cam[1]
    
    # Check quota if enabled
    quota_enabled = False
    cursor.execute("SELECT value FROM settings WHERE key = 'quota_enabled'")
    quota_setting = cursor.fetchone()
    if quota_setting and quota_setting[0] == 'true':
        quota_enabled = True
    
    status = "unknown"
    action = "unknown_plate"
    
    if plate:
        plate_status = plate.get('status', 'allowed')
        if plate_status == 'allowed':
            # Check quota
            if quota_enabled and plate.get('apartment_id') and direction == "entry":
                cursor.execute("SELECT quota, current_inside FROM apartments WHERE id = ?", (plate['apartment_id'],))
                apt = cursor.fetchone()
                if apt and apt[1] >= apt[0]:
                    status = "denied"
                    action = "quota_exceeded"
                else:
                    status = "allowed"
                    action = "entry_allowed"
                    # Update current_inside
                    if apt:
                        cursor.execute("UPDATE apartments SET current_inside = current_inside + 1 WHERE id = ?", (plate['apartment_id'],))
            else:
                status = "allowed"
                action = "entry_allowed"
        elif plate_status == 'guest':
            status = "guest"
            action = "guest_entry"
        else:
            status = "denied"
            action = "blacklisted"
    
    # Handle exit - decrease counter
    if quota_enabled and plate and plate.get('apartment_id') and direction == "exit":
        cursor.execute("UPDATE apartments SET current_inside = MAX(0, current_inside - 1) WHERE id = ?", (plate['apartment_id'],))
    
    # Get owner info
    owner_name = plate.get('owner_name') if plate else None
    owner_surname = plate.get('owner_surname') if plate else None
    apartment_number = None
    block_name = None
    site_name = None
    
    if plate and plate.get('apartment_id'):
        cursor.execute("""
            SELECT a.number, b.name, s.name
            FROM apartments a
            LEFT JOIN blocks b ON a.block_id = b.id
            LEFT JOIN sites s ON b.site_id = s.id
            WHERE a.id = ?
        """, (plate['apartment_id'],))
        apt_info = cursor.fetchone()
        if apt_info:
            apartment_number = apt_info[0]
            block_name = apt_info[1]
            site_name = apt_info[2]
    
    # Create log
    log_id = str(uuid.uuid4())
    now = get_current_time()
    camera_name = None
    gate_name = None
    
    if camera_id:
        cursor.execute("SELECT name FROM cameras WHERE id = ?", (camera_id,))
        cam = cursor.fetchone()
        if cam:
            camera_name = cam[0]
    if gate_id:
        cursor.execute("SELECT name FROM gates WHERE id = ?", (gate_id,))
        g = cursor.fetchone()
        if g:
            gate_name = g[0]
    
    cursor.execute(
        """INSERT INTO logs (id, plate_number, owner_name, owner_surname, apartment_number, block_name, site_name, camera_id, camera_name, gate_id, gate_name, action, status, direction, confidence, image_url, created_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (log_id, normalized_plate, owner_name, owner_surname, apartment_number, block_name, site_name, camera_id, camera_name, gate_id, gate_name, action, status, direction, confidence, image_url, now)
    )
    conn.commit()
    conn.close()
    
    return {
        "plate_number": normalized_plate,
        "status": status,
        "action": action,
        "confidence": confidence,
        "owner_name": owner_name,
        "owner_surname": owner_surname,
        "apartment_number": apartment_number,
        "block_name": block_name,
        "site_name": site_name,
        "direction": direction,
        "gate_id": gate_id
    }

# Export API - Excel Format
@api_router.get("/export/excel")
async def export_all_data_excel():
    """Export all data to Excel file - User friendly format"""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.comments import Comment
    
    conn = get_db()
    cursor = conn.cursor()
    
    wb = Workbook()
    
    # Sites Sheet
    ws_sites = wb.active
    ws_sites.title = "Siteler"
    ws_sites.append(["Site Adi", "Adres", "Aciklama", "Hosgeldiniz Mesaji", "Gule Gule Mesaji"])
    cursor.execute("SELECT * FROM sites")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        ws_sites.append([r['name'], r.get('address',''), r.get('description',''), r.get('welcome_message','Hosgeldiniz'), r.get('goodbye_message','Gule Gule')])
    
    # Blocks Sheet
    ws_blocks = wb.create_sheet("Bloklar")
    ws_blocks.append(["Site Adi", "Blok Adi", "Daire Sayisi"])
    cursor.execute("SELECT b.*, s.name as site_name FROM blocks b LEFT JOIN sites s ON b.site_id = s.id")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        ws_blocks.append([r.get('site_name',''), r['name'], r['apartment_count']])
    
    # Apartments Sheet - Not needed for import, shown for reference
    ws_apts = wb.create_sheet("Daireler")
    ws_apts.append(["Site Adi", "Blok Adi", "Daire No", "Kota"])
    cursor.execute("""
        SELECT a.*, b.name as block_name, s.name as site_name 
        FROM apartments a 
        LEFT JOIN blocks b ON a.block_id = b.id 
        LEFT JOIN sites s ON b.site_id = s.id
    """)
    for row in cursor.fetchall():
        r = row_to_dict(row)
        ws_apts.append([r.get('site_name',''), r.get('block_name',''), r['number'], r['quota']])
    
    # Plates Sheet - User friendly with Site/Block/Apartment names
    ws_plates = wb.create_sheet("Plakalar")
    ws_plates.append(["Plaka No", "Ad", "Soyad", "Site Adi", "Blok Adi", "Daire No", "Durum (1=Izinli, 0=Yasakli)"])
    cursor.execute("""
        SELECT p.*, a.number as apt_number, b.name as block_name, s.name as site_name
        FROM plates p
        LEFT JOIN apartments a ON p.apartment_id = a.id
        LEFT JOIN blocks b ON a.block_id = b.id
        LEFT JOIN sites s ON b.site_id = s.id
    """)
    for row in cursor.fetchall():
        r = row_to_dict(row)
        plate_nums = json.loads(r['plate_numbers']) if r['plate_numbers'] else []
        # Convert status to 1/0
        status_val = 1 if r['status'] == 'allowed' else 0
        for plate in plate_nums:
            ws_plates.append([
                plate, 
                r.get('owner_name',''), 
                r.get('owner_surname',''), 
                r.get('site_name',''),
                r.get('block_name',''),
                r.get('apt_number',''),
                status_val
            ])
    
    # Add example/help sheet
    ws_help = wb.create_sheet("ORNEK")
    ws_help.append(["=== PLAKALAR SAYFASI FORMATI ==="])
    ws_help.append(["Plaka No", "Ad", "Soyad", "Site Adi", "Blok Adi", "Daire No", "Durum"])
    ws_help.append(["06DBN786", "Yahya", "Kilicaslan", "Gunestepe", "A Blok", "1", "1"])
    ws_help.append(["06AE458", "Hilal", "Kilicaslan", "Gunestepe", "A Blok", "1", "1"])
    ws_help.append(["34ABC123", "Mehmet", "Demir", "Gunestepe", "B Blok", "5", "1"])
    ws_help.append(["35XY999", "Ayse", "Yilmaz", "Gunestepe", "A Blok", "3", "0"])
    ws_help.append([])
    ws_help.append(["=== DURUM DEGERLERI ==="])
    ws_help.append(["1 = Izinli (Giris yapabilir)"])
    ws_help.append(["0 = Yasakli (Giris yapamaz)"])
    ws_help.append([])
    ws_help.append(["=== NOT ==="])
    ws_help.append(["- Ayni dairede birden fazla kisi/arac olabilir"])
    ws_help.append(["- Her plaka ayri satirda olmali"])
    ws_help.append(["- Site ve Blok onceden tanimli olmali"])
    
    # Style headers
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    help_fill = PatternFill(start_color="FFC000", end_color="FFC000", fill_type="solid")
    
    for ws in [ws_sites, ws_blocks, ws_apts, ws_plates]:
        for cell in ws[1]:
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center")
        for column in ws.columns:
            max_length = 0
            column_letter = column[0].column_letter
            for cell in column:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(str(cell.value))
                except:
                    pass
            ws.column_dimensions[column_letter].width = min(max_length + 2, 50)
    
    # Style help sheet
    for cell in ws_help[1]:
        if cell.value:
            cell.font = Font(bold=True)
            cell.fill = help_fill
    for cell in ws_help[2]:
        if cell.value:
            cell.font = header_font
            cell.fill = header_fill
    
    conn.close()
    
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    filename = f"plategate_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@api_router.post("/import/excel")
async def import_excel_data(file: UploadFile = File(...)):
    """Import data from Excel file - User friendly format with Site/Block/Apartment names"""
    from openpyxl import load_workbook
    
    content = await file.read()
    wb = load_workbook(io.BytesIO(content))
    
    conn = get_db()
    cursor = conn.cursor()
    now = get_current_time()
    
    results = {"sites": 0, "blocks": 0, "apartments": 0, "plates": 0, "errors": []}
    
    # Import Sites (Site Adi, Adres, Aciklama, Hosgeldiniz, Gule Gule)
    if "Siteler" in wb.sheetnames:
        ws = wb["Siteler"]
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row[0]:  # Skip empty rows (Site Adi is first column now)
                continue
            try:
                # Check if site exists by name
                cursor.execute("SELECT id FROM sites WHERE name = ?", (row[0],))
                existing = cursor.fetchone()
                if existing:
                    site_id = existing[0]
                    cursor.execute(
                        """UPDATE sites SET address=?, description=?, welcome_message=?, goodbye_message=?, updated_at=? WHERE id=?""",
                        (row[1] or '', row[2] or '', row[3] or 'Hosgeldiniz', row[4] or 'Gule Gule', now, site_id)
                    )
                else:
                    site_id = str(uuid.uuid4())
                    cursor.execute(
                        """INSERT INTO sites (id, name, address, description, welcome_message, goodbye_message, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                        (site_id, row[0], row[1] or '', row[2] or '', row[3] or 'Hosgeldiniz', row[4] or 'Gule Gule', now, now)
                    )
                results["sites"] += 1
            except Exception as e:
                results["errors"].append(f"Siteler satir {row_idx}: {str(e)}")
    
    # Import Blocks (Site Adi, Blok Adi, Daire Sayisi)
    if "Bloklar" in wb.sheetnames:
        ws = wb["Bloklar"]
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row[0] or not row[1]:  # Skip if no site name or block name
                continue
            try:
                # Find site by name
                cursor.execute("SELECT id FROM sites WHERE name = ?", (row[0],))
                site_row = cursor.fetchone()
                if not site_row:
                    results["errors"].append(f"Bloklar satir {row_idx}: Site bulunamadi: {row[0]}")
                    continue
                site_id = site_row[0]
                
                # Check if block exists
                cursor.execute("SELECT id FROM blocks WHERE site_id = ? AND name = ?", (site_id, row[1]))
                existing = cursor.fetchone()
                if existing:
                    block_id = existing[0]
                    cursor.execute(
                        """UPDATE blocks SET apartment_count=?, updated_at=? WHERE id=?""",
                        (row[2] or 0, now, block_id)
                    )
                else:
                    block_id = str(uuid.uuid4())
                    cursor.execute(
                        """INSERT INTO blocks (id, site_id, name, apartment_count, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?)""",
                        (block_id, site_id, row[1], row[2] or 0, now, now)
                    )
                    # Create apartments
                    apt_count = int(row[2] or 0)
                    for apt_num in range(1, apt_count + 1):
                        apt_id = str(uuid.uuid4())
                        cursor.execute(
                            """INSERT OR IGNORE INTO apartments (id, block_id, number, quota, current_inside, created_at, updated_at)
                            VALUES (?, ?, ?, 4, 0, ?, ?)""",
                            (apt_id, block_id, str(apt_num), now, now)
                        )
                results["blocks"] += 1
            except Exception as e:
                results["errors"].append(f"Bloklar satir {row_idx}: {str(e)}")
    
    # Import Plates (Plaka No, Ad, Soyad, Site Adi, Blok Adi, Daire No, Durum 1/0)
    if "Plakalar" in wb.sheetnames:
        ws = wb["Plakalar"]
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row[0]:  # Skip if no plate number
                continue
            try:
                plate_number = str(row[0]).strip().upper().replace(" ", "").replace("-", "")
                owner_name = str(row[1] or '')
                owner_surname = str(row[2] or '')
                site_name = str(row[3] or '') if row[3] else None
                block_name = str(row[4] or '') if row[4] else None
                apt_number = str(row[5] or '') if row[5] else None
                status_val = row[6] if len(row) > 6 else 1
                
                # Convert 1/0 to allowed/denied
                if status_val == 1 or status_val == '1' or str(status_val).lower() in ['izinli', 'allowed', 'evet', 'yes']:
                    status = 'allowed'
                else:
                    status = 'denied'
                
                # Find apartment_id by names
                apartment_id = None
                if site_name and block_name and apt_number:
                    cursor.execute("""
                        SELECT a.id FROM apartments a
                        JOIN blocks b ON a.block_id = b.id
                        JOIN sites s ON b.site_id = s.id
                        WHERE s.name = ? AND b.name = ? AND a.number = ?
                    """, (site_name, block_name, apt_number))
                    apt_row = cursor.fetchone()
                    if apt_row:
                        apartment_id = apt_row[0]
                
                # Check if plate already exists
                cursor.execute("SELECT id, plate_numbers FROM plates WHERE plate_numbers LIKE ?", (f'%{plate_number}%',))
                existing = cursor.fetchone()
                
                if existing:
                    # Update existing
                    cursor.execute(
                        """UPDATE plates SET owner_name=?, owner_surname=?, apartment_id=?, status=?, updated_at=? WHERE id=?""",
                        (owner_name, owner_surname, apartment_id, status, now, existing[0])
                    )
                else:
                    # Create new
                    plate_id = str(uuid.uuid4())
                    cursor.execute(
                        """INSERT INTO plates (id, plate_numbers, owner_name, owner_surname, apartment_id, status, is_active, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)""",
                        (plate_id, json.dumps([plate_number]), owner_name, owner_surname, apartment_id, status, now, now)
                    )
                results["plates"] += 1
            except Exception as e:
                results["errors"].append(f"Plakalar satir {row_idx}: {str(e)}")
    
    conn.commit()
    conn.close()
    
    return {
        "success": True,
        "message": f"Import tamamlandi: {results['sites']} site, {results['blocks']} blok, {results['plates']} plaka",
        "details": results
    }

# Legacy CSV export (keep for backward compatibility)
@api_router.get("/export/all")
async def export_all_data():
    conn = get_db()
    cursor = conn.cursor()
    
    output = io.StringIO()
    
    # Sites
    output.write("=== SITES ===\n")
    output.write("id,name,address,description,welcome_message,goodbye_message\n")
    cursor.execute("SELECT * FROM sites")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        output.write(f"{r['id']},{r['name']},{r.get('address','')},{r.get('description','')},{r.get('welcome_message','')},{r.get('goodbye_message','')}\n")
    
    # Blocks
    output.write("\n=== BLOCKS ===\n")
    output.write("id,site_id,name,apartment_count\n")
    cursor.execute("SELECT * FROM blocks")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        output.write(f"{r['id']},{r['site_id']},{r['name']},{r['apartment_count']}\n")
    
    # Apartments
    output.write("\n=== APARTMENTS ===\n")
    output.write("id,block_id,number,quota\n")
    cursor.execute("SELECT * FROM apartments")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        output.write(f"{r['id']},{r['block_id']},{r['number']},{r['quota']}\n")
    
    # Plates
    output.write("\n=== PLATES ===\n")
    output.write("id,plate_numbers,owner_name,owner_surname,apartment_id,status\n")
    cursor.execute("SELECT * FROM plates")
    for row in cursor.fetchall():
        r = row_to_dict(row)
        output.write(f"{r['id']},{r['plate_numbers']},{r.get('owner_name','')},{r.get('owner_surname','')},{r.get('apartment_id','')},{r['status']}\n")
    
    conn.close()
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=plategate_export.csv"}
    )

@api_router.post("/import/plates")
async def import_plates(file: UploadFile = File(...)):
    content = await file.read()
    decoded = content.decode('utf-8')
    reader = csv.DictReader(io.StringIO(decoded))
    
    conn = get_db()
    cursor = conn.cursor()
    now = get_current_time()
    count = 0
    
    for row in reader:
        plate_id = str(uuid.uuid4())
        plate_numbers = json.dumps([row.get('plate_number', '').upper().replace(" ", "")])
        cursor.execute(
            """INSERT OR REPLACE INTO plates (id, plate_numbers, owner_name, owner_surname, apartment_id, status, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)""",
            (plate_id, plate_numbers, row.get('owner_name'), row.get('owner_surname'), row.get('apartment_id'), row.get('status', 'allowed'), now, now)
        )
        count += 1
    
    conn.commit()
    conn.close()
    
    return {"message": f"Imported {count} plates"}

# OCR API Endpoints
@api_router.post("/ocr/read")
async def ocr_read_plate(file: UploadFile = File(...)):
    """Read plate from uploaded image using OpenVINO + PaddleOCR"""
    if not ENGINE_AVAILABLE:
        raise HTTPException(status_code=503, detail="OCR engine not available")
    
    try:
        contents = await file.read()
        engine = get_plate_engine()
        results = engine.read_from_bytes(contents)
        
        if results:
            best = results[0]
            return {
                "success": True,
                "plate_number": best['plate'],
                "plate_formatted": best['plate_formatted'],
                "confidence": best['confidence'],
                "bbox": best.get('bbox'),
                "all_results": results
            }
        else:
            return {
                "success": False,
                "message": "No plate detected"
            }
    except Exception as e:
        logger.error(f"OCR read error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/ocr/status")
async def ocr_status():
    """Get OCR engine status"""
    if not ENGINE_AVAILABLE:
        return {
            "available": False,
            "openvino": False,
            "easyocr": False,
            "message": "OCR engine not loaded"
        }
    
    try:
        engine = get_plate_engine()
        status = engine.get_status()
        return {
            "available": status.get('ready', False),
            "openvino": status.get('openvino_loaded', False),
            "easyocr": status.get('ocr_ready', False),
            "message": "OpenVINO + EasyOCR ready" if status.get('ready') else "Engine loading..."
        }
    except Exception as e:
        return {
            "available": False,
            "openvino": False,
            "easyocr": False,
            "message": str(e)
        }

# Stream API Endpoints
@api_router.post("/stream/start/{camera_id}")
async def start_stream(camera_id: str):
    """Start stream for a camera"""
    if not ENGINE_AVAILABLE:
        raise HTTPException(status_code=503, detail="Stream manager not available")
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,))
    camera = row_to_dict(cursor.fetchone())
    conn.close()
    
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    
    try:
        manager = get_stream_manager()
        success = manager.add_camera(
            camera_id=camera_id,
            stream_url=camera.get('stream_url'),
            stream_type=camera.get('stream_type', 'rtsp'),
            webcam_id=camera.get('webcam_id', '0'),
            username=camera.get('rtsp_username'),
            password=camera.get('rtsp_password')
        )
        
        if success:
            return {"success": True, "message": f"Stream started for {camera_id}"}
        else:
            return {"success": False, "message": "Stream already running or failed"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/stream/stop/{camera_id}")
async def stop_stream(camera_id: str):
    """Stop stream for a camera"""
    if not ENGINE_AVAILABLE:
        raise HTTPException(status_code=503, detail="Stream manager not available")
    
    try:
        manager = get_stream_manager()
        manager.remove_camera(camera_id)
        return {"success": True, "message": f"Stream stopped for {camera_id}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/stream/frame/{camera_id}")
async def get_stream_frame(camera_id: str):
    """Get current frame from camera as JPEG"""
    if not ENGINE_AVAILABLE:
        raise HTTPException(status_code=503, detail="Stream manager not available")
    
    try:
        manager = get_stream_manager()
        frame_bytes = manager.get_frame(camera_id)
        
        if frame_bytes:
            return Response(content=frame_bytes, media_type="image/jpeg")
        else:
            raise HTTPException(status_code=404, detail="No frame available")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/stream/frame64/{camera_id}")
async def get_stream_frame_base64(camera_id: str):
    """Get current frame as base64"""
    if not ENGINE_AVAILABLE:
        return {"frame": None, "error": "Stream manager not available"}
    
    try:
        manager = get_stream_manager()
        frame_b64 = manager.get_frame_base64(camera_id)
        
        return {"frame": frame_b64}
    except Exception as e:
        return {"frame": None, "error": str(e)}

@api_router.get("/stream/status")
async def get_all_stream_status():
    """Get status of all streams"""
    if not ENGINE_AVAILABLE:
        return {"streams": {}, "available": False}
    
    try:
        manager = get_stream_manager()
        return {"streams": manager.get_status(), "available": True}
    except Exception as e:
        return {"streams": {}, "available": False, "error": str(e)}

# Root endpoint
@api_router.get("/")
async def root():
    return {
        "message": "PlateGate API v2.0", 
        "status": "running",
        "engine_available": ENGINE_AVAILABLE
    }

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
