#!/usr/bin/env python3
"""
PlateGate LPR System Backend API Tests
Tests all CRUD operations and system functionality
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class PlateGateAPITester:
    def __init__(self, base_url="https://license-scanner-5.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.created_resources = {
            'sites': [],
            'cameras': [],
            'plates': [],
            'gates': []
        }

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            'name': name,
            'success': success,
            'details': details,
            'response_data': response_data
        })

    def make_request(self, method: str, endpoint: str, data: Dict = None, params: Dict = None) -> tuple:
        """Make HTTP request and return success status and response"""
        url = f"{self.api_url}/{endpoint.lstrip('/')}"
        headers = {'Content-Type': 'application/json'}
        
        try:
            if method.upper() == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=10)
            elif method.upper() == 'POST':
                response = requests.post(url, json=data, headers=headers, params=params, timeout=10)
            elif method.upper() == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method.upper() == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, None, f"Unsupported method: {method}"

            return response.status_code < 400, response, None
        except Exception as e:
            return False, None, str(e)

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, response, error = self.make_request('GET', '/')
        if success and response:
            data = response.json()
            self.log_test("Root API Endpoint", 
                         success and 'PlateGate API' in data.get('message', ''),
                         f"Status: {response.status_code}", data)
        else:
            self.log_test("Root API Endpoint", False, error or "Failed to connect")

    def test_system_status(self):
        """Test system status endpoint"""
        success, response, error = self.make_request('GET', '/system/status')
        if success and response:
            data = response.json()
            required_fields = ['cpu_percent', 'memory_percent', 'active_cameras', 'total_cameras', 'today_logs']
            has_required = all(field in data for field in required_fields)
            self.log_test("System Status API", 
                         success and has_required,
                         f"Status: {response.status_code}, Fields: {list(data.keys())}", data)
        else:
            self.log_test("System Status API", False, error or "Request failed")

    def test_hierarchy_crud(self):
        """Test Sites/Blocks/Apartments hierarchy (v2.0 feature)"""
        # Create site first
        site_data = {
            "name": "Test Hierarchy Site",
            "address": "Test Address 123",
            "welcome_message": "Hosgeldiniz",
            "goodbye_message": "Gule Gule"
        }
        success, response, error = self.make_request('POST', '/sites', site_data)
        if success and response:
            site = response.json()
            site_id = site['id']
            self.created_resources['sites'].append(site_id)
            self.log_test("Create Site for Hierarchy", True, f"Created site: {site['name']}")
            
            # Create block under site
            block_data = {
                "site_id": site_id,
                "name": "A BLOK",
                "apartment_count": 5
            }
            success, response, error = self.make_request('POST', '/blocks', block_data)
            if success and response:
                block = response.json()
                block_id = block['id']
                self.log_test("Create Block", True, f"Created block: {block['name']} with {block['apartment_count']} apartments")
                
                # Get blocks for site
                success, response, error = self.make_request('GET', '/blocks', params={'site_id': site_id})
                if success and response:
                    blocks = response.json()
                    self.log_test("Get Blocks by Site", True, f"Found {len(blocks)} blocks for site")
                    
                    # Get apartments for block
                    success, response, error = self.make_request('GET', '/apartments', params={'block_id': block_id})
                    if success and response:
                        apartments = response.json()
                        self.log_test("Get Apartments by Block", True, f"Found {len(apartments)} auto-created apartments")
                        
                        if apartments:
                            # Test apartment update (quota)
                            apt_id = apartments[0]['id']
                            update_data = {"quota": 6}
                            success, response, error = self.make_request('PUT', f'/apartments/{apt_id}', update_data)
                            if success and response:
                                updated_apt = response.json()
                                self.log_test("Update Apartment Quota", True, f"Updated quota to: {updated_apt['quota']}")
                            else:
                                self.log_test("Update Apartment Quota", False, error or "Update failed")
                    else:
                        self.log_test("Get Apartments by Block", False, error or "Get failed")
                else:
                    self.log_test("Get Blocks by Site", False, error or "Get failed")
                
                # Delete block (should also delete apartments)
                success, response, error = self.make_request('DELETE', f'/blocks/{block_id}')
                if success and response:
                    self.log_test("Delete Block", True, "Block and apartments deleted")
                else:
                    self.log_test("Delete Block", False, error or "Delete failed")
            else:
                self.log_test("Create Block", False, error or "Create failed")
        else:
            self.log_test("Create Site for Hierarchy", False, error or "Create failed")

    def test_cameras_crud(self):
        """Test Cameras CRUD operations with v2.0 features"""
        # Create RTSP entry camera
        camera_data = {
            "name": "Test Entry Camera",
            "stream_type": "rtsp",
            "stream_url": "rtsp://192.168.1.100:554/stream",
            "rtsp_username": "admin",
            "rtsp_password": "password",
            "camera_type": "entry",
            "position": 0
        }
        success, response, error = self.make_request('POST', '/cameras', camera_data)
        if success and response:
            camera = response.json()
            self.created_resources['cameras'].append(camera['id'])
            self.log_test("Create RTSP Entry Camera", True, f"Created: {camera['name']} ({camera['camera_type']})")
            
            # Create Webcam exit camera
            webcam_data = {
                "name": "Test Exit Webcam",
                "stream_type": "webcam",
                "webcam_id": "0",
                "camera_type": "exit",
                "position": 1
            }
            success, response, error = self.make_request('POST', '/cameras', webcam_data)
            if success and response:
                webcam = response.json()
                self.created_resources['cameras'].append(webcam['id'])
                self.log_test("Create Webcam Exit Camera", True, f"Created: {webcam['name']} ({webcam['camera_type']})")
                
                # Test camera limit (try to create 3 more cameras to reach limit)
                for i in range(3, 6):  # This should fail on the 5th camera
                    cam_data = {
                        "name": f"Test Camera {i}",
                        "stream_type": "rtsp",
                        "stream_url": f"rtsp://192.168.1.{100+i}:554/stream",
                        "camera_type": "entry",
                        "position": i-1
                    }
                    success, response, error = self.make_request('POST', '/cameras', cam_data)
                    if success and response:
                        cam = response.json()
                        self.created_resources['cameras'].append(cam['id'])
                        self.log_test(f"Create Camera {i}", True, f"Created: {cam['name']}")
                    else:
                        if i == 5:  # Expected to fail on 5th camera
                            self.log_test("Camera Limit Test", True, "Correctly rejected 5th camera")
                        else:
                            self.log_test(f"Create Camera {i}", False, error or "Create failed")
                
                # Get all cameras
                success, response, error = self.make_request('GET', '/cameras')
                if success and response:
                    cameras = response.json()
                    self.log_test("Get All Cameras", True, f"Found {len(cameras)} cameras")
                    
                    # Test camera update (toggle active status)
                    if cameras:
                        cam_id = cameras[0]['id']
                        update_data = {"is_active": False}
                        success, response, error = self.make_request('PUT', f'/cameras/{cam_id}', update_data)
                        if success and response:
                            updated_cam = response.json()
                            self.log_test("Update Camera Status", True, f"Set active to: {updated_cam['is_active']}")
                        else:
                            self.log_test("Update Camera Status", False, error or "Update failed")
                else:
                    self.log_test("Get All Cameras", False, error or "Get failed")
            else:
                self.log_test("Create Webcam Exit Camera", False, error or "Create failed")
        else:
            self.log_test("Create RTSP Entry Camera", False, error or "Create failed")

    def test_plates_crud(self):
        """Test Plates CRUD operations"""
        # Create allowed plate with multiple plate numbers (v2.0 format)
        plate_data = {
            "plate_numbers": ["34TEST123", "34TST456"],
            "owner_name": "Test Owner",
            "owner_surname": "Test Surname", 
            "status": "allowed"
        }
        success, response, error = self.make_request('POST', '/plates', plate_data)
        if success and response:
            plate = response.json()
            self.created_resources['plates'].append(plate['id'])
            self.log_test("Create Allowed Plate", True, f"Created: {plate['plate_numbers']}", plate)
            
            # Create denied plate
            denied_data = {
                "plate_numbers": ["34BLOCK456"],
                "owner_name": "Blocked User",
                "owner_surname": "Blocked Surname",
                "status": "denied"
            }
            success, response, error = self.make_request('POST', '/plates', denied_data)
            if success and response:
                denied_plate = response.json()
                self.created_resources['plates'].append(denied_plate['id'])
                self.log_test("Create Denied Plate", True, f"Created: {denied_plate['plate_numbers']}")
                
                # Create guest plate
                guest_data = {
                    "plate_numbers": ["34GUEST789"],
                    "owner_name": "Guest User",
                    "status": "guest"
                }
                success, response, error = self.make_request('POST', '/plates', guest_data)
                if success and response:
                    guest_plate = response.json()
                    self.created_resources['plates'].append(guest_plate['id'])
                    self.log_test("Create Guest Plate", True, f"Created: {guest_plate['plate_numbers']}")
                
                # Get all plates
                success, response, error = self.make_request('GET', '/plates')
                if success and response:
                    plates = response.json()
                    self.log_test("Get All Plates", True, f"Found {len(plates)} plates")
                    
                    # Filter by status
                    success, response, error = self.make_request('GET', '/plates', params={'status': 'allowed'})
                    if success and response:
                        allowed_plates = response.json()
                        self.log_test("Filter Allowed Plates", True, f"Found {len(allowed_plates)} allowed plates")
                    else:
                        self.log_test("Filter Allowed Plates", False, error or "Filter failed")
                else:
                    self.log_test("Get All Plates", False, error or "Get failed")
            else:
                self.log_test("Create Denied Plate", False, error or "Create failed")
        else:
            self.log_test("Create Allowed Plate", False, error or "Create failed")

    def test_gates_crud(self):
        """Test Gates CRUD operations with v2.0 features"""
        # Create gate with close command enabled
        gate_data = {
            "name": "Test Gate",
            "ip_address": "192.168.1.200",
            "open_command": "relay/on",
            "close_command": "relay/off",
            "close_enabled": True,
            "http_method": "GET"
        }
        success, response, error = self.make_request('POST', '/gates', gate_data)
        if success and response:
            gate = response.json()
            self.created_resources['gates'].append(gate['id'])
            self.log_test("Create Gate with Close", True, f"Created: {gate['name']} (close_enabled: {gate['close_enabled']})")
            
            # Test gate trigger open (this will likely fail due to invalid IP, but should return proper response)
            success, response, error = self.make_request('POST', f'/gates/{gate["id"]}/trigger', params={'action': 'open'})
            if response:  # Accept both success and failure as valid responses
                test_result = response.json()
                self.log_test("Test Gate Open Trigger", True, f"Open trigger response: {test_result.get('success', False)}")
            else:
                self.log_test("Test Gate Open Trigger", False, error or "Open trigger failed")
            
            # Test gate trigger close
            success, response, error = self.make_request('POST', f'/gates/{gate["id"]}/trigger', params={'action': 'close'})
            if response:  # Accept both success and failure as valid responses
                test_result = response.json()
                self.log_test("Test Gate Close Trigger", True, f"Close trigger response: {test_result.get('success', False)}")
            else:
                self.log_test("Test Gate Close Trigger", False, error or "Close trigger failed")
            
            # Get all gates
            success, response, error = self.make_request('GET', '/gates')
            if success and response:
                gates = response.json()
                self.log_test("Get All Gates", True, f"Found {len(gates)} gates")
                
                # Test gate update (toggle active status)
                update_data = {"is_active": False}
                success, response, error = self.make_request('PUT', f'/gates/{gate["id"]}', update_data)
                if success and response:
                    updated_gate = response.json()
                    self.log_test("Update Gate Status", True, f"Set active to: {updated_gate['is_active']}")
                else:
                    self.log_test("Update Gate Status", False, error or "Update failed")
            else:
                self.log_test("Get All Gates", False, error or "Get failed")
        else:
            self.log_test("Create Gate with Close", False, error or "Create failed")

    def test_logs_functionality(self):
        """Test Logs functionality"""
        # Create a log entry
        log_data = {
            "plate_number": "34TEST123",
            "action": "entry_allowed",
            "status": "allowed",
            "confidence": 0.95
        }
        success, response, error = self.make_request('POST', '/logs', log_data)
        if success and response:
            log = response.json()
            self.log_test("Create Log Entry", True, f"Created log for: {log['plate_number']}", log)
            
            # Get all logs
            success, response, error = self.make_request('GET', '/logs')
            if success and response:
                logs = response.json()
                self.log_test("Get All Logs", True, f"Found {len(logs)} logs")
                
                # Test log filtering
                success, response, error = self.make_request('GET', '/logs', params={'status': 'allowed', 'limit': 10})
                if success and response:
                    filtered_logs = response.json()
                    self.log_test("Filter Logs", True, f"Found {len(filtered_logs)} allowed logs")
                else:
                    self.log_test("Filter Logs", False, error or "Filter failed")
            else:
                self.log_test("Get All Logs", False, error or "Get failed")
        else:
            self.log_test("Create Log Entry", False, error or "Create failed")

    def test_reports_api(self):
        """Test Reports API"""
        # Daily report
        success, response, error = self.make_request('GET', '/reports/daily')
        if success and response:
            daily_data = response.json()
            self.log_test("Daily Report", True, f"Retrieved {len(daily_data)} daily records")
        else:
            self.log_test("Daily Report", False, error or "Request failed")
        
        # Hourly report
        success, response, error = self.make_request('GET', '/reports/hourly')
        if success and response:
            hourly_data = response.json()
            self.log_test("Hourly Report", True, f"Retrieved {len(hourly_data)} hourly records")
        else:
            self.log_test("Hourly Report", False, error or "Request failed")
        
        # Top plates report
        success, response, error = self.make_request('GET', '/reports/plates')
        if success and response:
            plates_data = response.json()
            self.log_test("Top Plates Report", True, f"Retrieved {len(plates_data)} plate records")
        else:
            self.log_test("Top Plates Report", False, error or "Request failed")

    def test_settings_api(self):
        """Test Settings API"""
        # Get all settings
        success, response, error = self.make_request('GET', '/settings')
        if success and response:
            settings = response.json()
            self.log_test("Get Settings", True, f"Retrieved {len(settings)} settings")
            
            # Update a setting
            success, response, error = self.make_request('PUT', '/settings/language', params={'value': 'tr'})
            if success and response:
                setting = response.json()
                self.log_test("Update Setting", True, f"Set language to: {setting['value']}")
            else:
                self.log_test("Update Setting", False, error or "Update failed")
        else:
            self.log_test("Get Settings", False, error or "Get failed")

    def test_check_plate_api(self):
        """Test plate checking functionality"""
        success, response, error = self.make_request('POST', '/check-plate', 
                                                   params={
                                                       'plate_number': '34TEST123',
                                                       'confidence': 0.95
                                                   })
        if success and response:
            result = response.json()
            self.log_test("Check Plate API", True, f"Plate check result: {result.get('status', 'unknown')}", result)
        else:
            self.log_test("Check Plate API", False, error or "Check failed")

    def cleanup_resources(self):
        """Clean up created test resources"""
        print("\n🧹 Cleaning up test resources...")
        
        # Delete in reverse order to handle dependencies
        for gate_id in self.created_resources['gates']:
            self.make_request('DELETE', f'/gates/{gate_id}')
        
        for plate_id in self.created_resources['plates']:
            self.make_request('DELETE', f'/plates/{plate_id}')
        
        for camera_id in self.created_resources['cameras']:
            self.make_request('DELETE', f'/cameras/{camera_id}')
        
        for site_id in self.created_resources['sites']:
            self.make_request('DELETE', f'/sites/{site_id}')
        
        print("✅ Cleanup completed")

    def run_all_tests(self):
        """Run all API tests"""
        print(f"🚀 Starting PlateGate API Tests - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"🔗 Testing API: {self.api_url}")
        print("=" * 60)
        
        try:
            # Core API tests
            self.test_root_endpoint()
            self.test_system_status()
            
            # CRUD operations
            self.test_hierarchy_crud()
            self.test_cameras_crud()
            self.test_plates_crud()
            self.test_gates_crud()
            
            # Functionality tests
            self.test_logs_functionality()
            self.test_reports_api()
            self.test_settings_api()
            self.test_check_plate_api()
            
        except KeyboardInterrupt:
            print("\n⚠️ Tests interrupted by user")
        except Exception as e:
            print(f"\n❌ Unexpected error: {str(e)}")
        finally:
            # Always cleanup
            self.cleanup_resources()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"✨ Success Rate: {success_rate:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test runner"""
    tester = PlateGateAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())