"""
PlateGate API Tests - Turkish License Plate Recognition System
Tests: Cameras, Logs, Stream, OCR Status APIs
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestCamerasAPI:
    """Camera endpoint tests"""
    
    def test_get_cameras_returns_list(self):
        """GET /api/cameras - should return camera list"""
        response = requests.get(f"{BASE_URL}/api/cameras")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Verify camera structure if cameras exist
        if len(data) > 0:
            camera = data[0]
            assert 'id' in camera
            assert 'name' in camera
            assert 'stream_type' in camera
            assert 'is_active' in camera
            print(f"✓ Found {len(data)} camera(s)")
            print(f"  Camera: {camera['name']} (ID: {camera['id']})")

class TestLogsAPI:
    """Logs endpoint tests"""
    
    def test_get_logs_returns_list(self):
        """GET /api/logs - should return logs list"""
        response = requests.get(f"{BASE_URL}/api/logs", params={"limit": 10})
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Found {len(data)} log(s)")
        # Verify log structure if logs exist
        if len(data) > 0:
            log = data[0]
            assert 'id' in log
            assert 'plate_number' in log
            assert 'status' in log
            assert 'created_at' in log
            print(f"  Latest: {log['plate_number']} - {log['status']}")
    
    def test_get_logs_with_limit(self):
        """GET /api/logs?limit=5 - should respect limit parameter"""
        response = requests.get(f"{BASE_URL}/api/logs", params={"limit": 5})
        assert response.status_code == 200
        data = response.json()
        assert len(data) <= 5
        print(f"✓ Limit parameter works - returned {len(data)} logs")

class TestStreamAPI:
    """Stream endpoint tests"""
    
    def test_get_stream_status(self):
        """GET /api/stream/status - should return stream status"""
        response = requests.get(f"{BASE_URL}/api/stream/status")
        assert response.status_code == 200
        data = response.json()
        assert 'streams' in data
        assert 'available' in data
        print(f"✓ Stream status: available={data['available']}")
        print(f"  Active streams: {len(data['streams'])}")
    
    def test_start_stream(self):
        """POST /api/stream/start/{camera_id} - should start stream"""
        # First get a camera ID
        cameras_response = requests.get(f"{BASE_URL}/api/cameras")
        cameras = cameras_response.json()
        
        if len(cameras) == 0:
            pytest.skip("No cameras available to test stream start")
        
        camera_id = cameras[0]['id']
        response = requests.post(f"{BASE_URL}/api/stream/start/{camera_id}")
        assert response.status_code == 200
        data = response.json()
        assert 'success' in data
        assert data['success'] == True
        print(f"✓ Stream start successful for camera {camera_id}")
    
    def test_get_frame64(self):
        """GET /api/stream/frame64/{camera_id} - should return frame data"""
        # First get a camera ID
        cameras_response = requests.get(f"{BASE_URL}/api/cameras")
        cameras = cameras_response.json()
        
        if len(cameras) == 0:
            pytest.skip("No cameras available to test frame")
        
        camera_id = cameras[0]['id']
        response = requests.get(f"{BASE_URL}/api/stream/frame64/{camera_id}")
        assert response.status_code == 200
        data = response.json()
        assert 'frame' in data
        # Frame can be null if no webcam connected (expected in test env)
        print(f"✓ Frame64 endpoint works - frame={'present' if data['frame'] else 'null (no webcam)'}")

class TestOCRStatusAPI:
    """OCR Status endpoint tests"""
    
    def test_get_ocr_status(self):
        """GET /api/ocr/status - should return OCR engine status"""
        response = requests.get(f"{BASE_URL}/api/ocr/status")
        assert response.status_code == 200
        data = response.json()
        assert 'available' in data
        assert 'openvino' in data
        assert 'easyocr' in data
        print(f"✓ OCR Status: available={data['available']}")
        print(f"  OpenVINO: {data['openvino']}, EasyOCR: {data['easyocr']}")

class TestSystemAPI:
    """System status endpoint tests"""
    
    def test_get_system_status(self):
        """GET /api/system/status - should return system metrics"""
        response = requests.get(f"{BASE_URL}/api/system/status")
        assert response.status_code == 200
        data = response.json()
        assert 'cpu_percent' in data
        assert 'memory_percent' in data
        assert 'active_cameras' in data
        assert 'total_cameras' in data
        print(f"✓ System Status: CPU={data['cpu_percent']:.1f}%, RAM={data['memory_percent']:.1f}%")
        print(f"  Cameras: {data['active_cameras']}/{data['total_cameras']}")

if __name__ == "__main__":
    pytest.main([__file__, "-v"])
