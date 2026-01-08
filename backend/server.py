from fastapi import FastAPI, APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse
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
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    ''')
    
    # Cameras table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS cameras (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            site_id TEXT,
            stream_url TEXT NOT NULL,
            stream_type TEXT NOT NULL DEFAULT 'rtsp',
            is_active INTEGER DEFAULT 1,
            position INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (site_id) REFERENCES sites(id)
        )
    ''')
    
    # Plates table (whitelist/blacklist)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS plates (
            id TEXT PRIMARY KEY,
            plate_number TEXT NOT NULL UNIQUE,
            owner_name TEXT,
            vehicle_type TEXT,
            list_type TEXT NOT NULL DEFAULT 'whitelist',
            site_id TEXT,
            notes TEXT,
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (site_id) REFERENCES sites(id)
        )
    ''')
    
    # Gates table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS gates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            site_id TEXT,
            ip_address TEXT NOT NULL,
            open_command TEXT NOT NULL,
            close_command TEXT,
            http_method TEXT DEFAULT 'GET',
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (site_id) REFERENCES sites(id)
        )
    ''')
    
    # Logs table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS logs (
            id TEXT PRIMARY KEY,
            plate_number TEXT NOT NULL,
            camera_id TEXT,
            camera_name TEXT,
            gate_id TEXT,
            gate_name TEXT,
            site_id TEXT,
            site_name TEXT,
            action TEXT NOT NULL,
            status TEXT NOT NULL,
            confidence REAL,
            image_url TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (camera_id) REFERENCES cameras(id),
            FOREIGN KEY (gate_id) REFERENCES gates(id),
            FOREIGN KEY (site_id) REFERENCES sites(id)
        )
    ''')
    
    # Settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    conn.commit()
    conn.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")

# Pydantic Models
class SiteCreate(BaseModel):
    name: str
    address: Optional[str] = None
    description: Optional[str] = None

class SiteUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None

class Site(BaseModel):
    id: str
    name: str
    address: Optional[str]
    description: Optional[str]
    created_at: str
    updated_at: str

class CameraCreate(BaseModel):
    name: str
    site_id: Optional[str] = None
    stream_url: str
    stream_type: str = "rtsp"
    position: int = 0

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    site_id: Optional[str] = None
    stream_url: Optional[str] = None
    stream_type: Optional[str] = None
    is_active: Optional[bool] = None
    position: Optional[int] = None

class Camera(BaseModel):
    id: str
    name: str
    site_id: Optional[str]
    stream_url: str
    stream_type: str
    is_active: bool
    position: int
    created_at: str
    updated_at: str

class PlateCreate(BaseModel):
    plate_number: str
    owner_name: Optional[str] = None
    vehicle_type: Optional[str] = None
    list_type: str = "whitelist"
    site_id: Optional[str] = None
    notes: Optional[str] = None

class PlateUpdate(BaseModel):
    plate_number: Optional[str] = None
    owner_name: Optional[str] = None
    vehicle_type: Optional[str] = None
    list_type: Optional[str] = None
    site_id: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

class Plate(BaseModel):
    id: str
    plate_number: str
    owner_name: Optional[str]
    vehicle_type: Optional[str]
    list_type: str
    site_id: Optional[str]
    notes: Optional[str]
    is_active: bool
    created_at: str
    updated_at: str

class GateCreate(BaseModel):
    name: str
    site_id: Optional[str] = None
    ip_address: str
    open_command: str
    close_command: Optional[str] = None
    http_method: str = "GET"

class GateUpdate(BaseModel):
    name: Optional[str] = None
    site_id: Optional[str] = None
    ip_address: Optional[str] = None
    open_command: Optional[str] = None
    close_command: Optional[str] = None
    http_method: Optional[str] = None
    is_active: Optional[bool] = None

class Gate(BaseModel):
    id: str
    name: str
    site_id: Optional[str]
    ip_address: str
    open_command: str
    close_command: Optional[str]
    http_method: str
    is_active: bool
    created_at: str
    updated_at: str

class Log(BaseModel):
    id: str
    plate_number: str
    camera_id: Optional[str]
    camera_name: Optional[str]
    gate_id: Optional[str]
    gate_name: Optional[str]
    site_id: Optional[str]
    site_name: Optional[str]
    action: str
    status: str
    confidence: Optional[float]
    image_url: Optional[str]
    created_at: str

class LogCreate(BaseModel):
    plate_number: str
    camera_id: Optional[str] = None
    gate_id: Optional[str] = None
    site_id: Optional[str] = None
    action: str
    status: str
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
@api_router.get("/sites", response_model=List[Site])
async def get_sites():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sites ORDER BY created_at DESC")
    sites = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return sites

@api_router.post("/sites", response_model=Site)
async def create_site(site: SiteCreate):
    conn = get_db()
    cursor = conn.cursor()
    site_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        "INSERT INTO sites (id, name, address, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        (site_id, site.name, site.address, site.description, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM sites WHERE id = ?", (site_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

@api_router.put("/sites/{site_id}", response_model=Site)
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

# Cameras API
@api_router.get("/cameras", response_model=List[Camera])
async def get_cameras():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM cameras ORDER BY position ASC")
    cameras = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for cam in cameras:
        cam['is_active'] = bool(cam['is_active'])
    return cameras

@api_router.get("/cameras/{camera_id}", response_model=Camera)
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

@api_router.post("/cameras", response_model=Camera)
async def create_camera(camera: CameraCreate):
    conn = get_db()
    cursor = conn.cursor()
    # Check camera limit (max 4)
    cursor.execute("SELECT COUNT(*) FROM cameras")
    count = cursor.fetchone()[0]
    if count >= 4:
        conn.close()
        raise HTTPException(status_code=400, detail="Maximum 4 cameras allowed")
    
    camera_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        "INSERT INTO cameras (id, name, site_id, stream_url, stream_type, is_active, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (camera_id, camera.name, camera.site_id, camera.stream_url, camera.stream_type, 1, camera.position, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.put("/cameras/{camera_id}", response_model=Camera)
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
@api_router.get("/plates", response_model=List[Plate])
async def get_plates(list_type: Optional[str] = None, site_id: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    query = "SELECT * FROM plates WHERE 1=1"
    params = []
    if list_type:
        query += " AND list_type = ?"
        params.append(list_type)
    if site_id:
        query += " AND site_id = ?"
        params.append(site_id)
    query += " ORDER BY created_at DESC"
    cursor.execute(query, params)
    plates = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for plate in plates:
        plate['is_active'] = bool(plate['is_active'])
    return plates

@api_router.post("/plates", response_model=Plate)
async def create_plate(plate: PlateCreate):
    conn = get_db()
    cursor = conn.cursor()
    plate_id = str(uuid.uuid4())
    now = get_current_time()
    try:
        cursor.execute(
            "INSERT INTO plates (id, plate_number, owner_name, vehicle_type, list_type, site_id, notes, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (plate_id, plate.plate_number.upper().replace(" ", ""), plate.owner_name, plate.vehicle_type, plate.list_type, plate.site_id, plate.notes, 1, now, now)
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Plate number already exists")
    cursor.execute("SELECT * FROM plates WHERE id = ?", (plate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.put("/plates/{plate_id}", response_model=Plate)
async def update_plate(plate_id: str, plate: PlateUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in plate.model_dump(exclude_unset=True).items():
        if field == 'is_active':
            value = 1 if value else 0
        if field == 'plate_number' and value:
            value = value.upper().replace(" ", "")
        updates.append(f"{field} = ?")
        values.append(value)
    if updates:
        updates.append("updated_at = ?")
        values.append(get_current_time())
        values.append(plate_id)
        try:
            cursor.execute(f"UPDATE plates SET {', '.join(updates)} WHERE id = ?", values)
            conn.commit()
        except sqlite3.IntegrityError:
            conn.close()
            raise HTTPException(status_code=400, detail="Plate number already exists")
    cursor.execute("SELECT * FROM plates WHERE id = ?", (plate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    if not result:
        raise HTTPException(status_code=404, detail="Plate not found")
    result['is_active'] = bool(result['is_active'])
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
@api_router.get("/gates", response_model=List[Gate])
async def get_gates():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM gates ORDER BY created_at DESC")
    gates = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    for gate in gates:
        gate['is_active'] = bool(gate['is_active'])
    return gates

@api_router.post("/gates", response_model=Gate)
async def create_gate(gate: GateCreate):
    conn = get_db()
    cursor = conn.cursor()
    gate_id = str(uuid.uuid4())
    now = get_current_time()
    cursor.execute(
        "INSERT INTO gates (id, name, site_id, ip_address, open_command, close_command, http_method, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (gate_id, gate.name, gate.site_id, gate.ip_address, gate.open_command, gate.close_command, gate.http_method, 1, now, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM gates WHERE id = ?", (gate_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    result['is_active'] = bool(result['is_active'])
    return result

@api_router.put("/gates/{gate_id}", response_model=Gate)
async def update_gate(gate_id: str, gate: GateUpdate):
    conn = get_db()
    cursor = conn.cursor()
    updates = []
    values = []
    for field, value in gate.model_dump(exclude_unset=True).items():
        if field == 'is_active':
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
    return result

@api_router.delete("/gates/{gate_id}")
async def delete_gate(gate_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM gates WHERE id = ?", (gate_id,))
    conn.commit()
    conn.close()
    return {"message": "Gate deleted"}

@api_router.post("/gates/{gate_id}/test")
async def test_gate(gate_id: str, action: str = "open"):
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
@api_router.get("/logs", response_model=List[Log])
async def get_logs(
    limit: int = Query(default=50, le=500),
    offset: int = 0,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    site_id: Optional[str] = None,
    status: Optional[str] = None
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
    if site_id:
        query += " AND site_id = ?"
        params.append(site_id)
    if status:
        query += " AND status = ?"
        params.append(status)
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])
    cursor.execute(query, params)
    logs = [row_to_dict(row) for row in cursor.fetchall()]
    conn.close()
    return logs

@api_router.post("/logs", response_model=Log)
async def create_log(log: LogCreate):
    conn = get_db()
    cursor = conn.cursor()
    log_id = str(uuid.uuid4())
    now = get_current_time()
    
    # Get camera name
    camera_name = None
    if log.camera_id:
        cursor.execute("SELECT name FROM cameras WHERE id = ?", (log.camera_id,))
        row = cursor.fetchone()
        if row:
            camera_name = row[0]
    
    # Get gate name
    gate_name = None
    if log.gate_id:
        cursor.execute("SELECT name FROM gates WHERE id = ?", (log.gate_id,))
        row = cursor.fetchone()
        if row:
            gate_name = row[0]
    
    # Get site name
    site_name = None
    if log.site_id:
        cursor.execute("SELECT name FROM sites WHERE id = ?", (log.site_id,))
        row = cursor.fetchone()
        if row:
            site_name = row[0]
    
    cursor.execute(
        "INSERT INTO logs (id, plate_number, camera_id, camera_name, gate_id, gate_name, site_id, site_name, action, status, confidence, image_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (log_id, log.plate_number, log.camera_id, camera_name, log.gate_id, gate_name, log.site_id, site_name, log.action, log.status, log.confidence, log.image_url, now)
    )
    conn.commit()
    cursor.execute("SELECT * FROM logs WHERE id = ?", (log_id,))
    result = row_to_dict(cursor.fetchone())
    conn.close()
    return result

# System Status API
@api_router.get("/system/status", response_model=SystemStatus)
async def get_system_status():
    conn = get_db()
    cursor = conn.cursor()
    
    # Get camera stats
    cursor.execute("SELECT COUNT(*) FROM cameras WHERE is_active = 1")
    active_cameras = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM cameras")
    total_cameras = cursor.fetchone()[0]
    
    # Get today's logs count
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    cursor.execute("SELECT COUNT(*) FROM logs WHERE created_at LIKE ?", (f"{today}%",))
    today_logs = cursor.fetchone()[0]
    conn.close()
    
    # System metrics
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    
    # Check GPU availability (simplified)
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
               SUM(CASE WHEN status = 'denied' THEN 1 ELSE 0 END) as denied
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

# Check plate API (for OCR worker simulation)
@api_router.post("/check-plate")
async def check_plate(plate_number: str, camera_id: Optional[str] = None, confidence: float = 0.95, image_url: Optional[str] = None):
    conn = get_db()
    cursor = conn.cursor()
    
    # Normalize plate number
    normalized_plate = plate_number.upper().replace(" ", "").replace("-", "")
    
    # Check if plate exists in database
    cursor.execute("SELECT * FROM plates WHERE plate_number = ? AND is_active = 1", (normalized_plate,))
    plate = row_to_dict(cursor.fetchone())
    
    # Determine status
    if plate:
        if plate['list_type'] == 'whitelist':
            status = 'allowed'
            action = 'entry_allowed'
        else:
            status = 'denied'
            action = 'entry_denied'
    else:
        status = 'unknown'
        action = 'unknown_plate'
    
    # Get camera info
    camera_name = None
    gate_id = None
    site_id = None
    if camera_id:
        cursor.execute("SELECT name, site_id FROM cameras WHERE id = ?", (camera_id,))
        cam = cursor.fetchone()
        if cam:
            camera_name = cam[0]
            site_id = cam[1]
    
    # Create log entry
    log_id = str(uuid.uuid4())
    now = get_current_time()
    
    cursor.execute(
        "INSERT INTO logs (id, plate_number, camera_id, camera_name, gate_id, gate_name, site_id, site_name, action, status, confidence, image_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (log_id, normalized_plate, camera_id, camera_name, gate_id, None, site_id, None, action, status, confidence, image_url, now)
    )
    conn.commit()
    conn.close()
    
    return {
        "plate_number": normalized_plate,
        "status": status,
        "action": action,
        "confidence": confidence,
        "owner_name": plate['owner_name'] if plate else None,
        "list_type": plate['list_type'] if plate else None
    }

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "PlateGate API v1.0", "status": "running"}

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
