"""
HTTP API Endpoint Tests
Simulates real HTTP requests through the WSGI layer.
"""

import sys
import os
import json
import importlib.util
import io

_backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)
_boot_path = os.path.join(_backend_dir, 'bootstrap.py')
if os.path.exists(_boot_path):
    _spec = importlib.util.spec_from_file_location('bootstrap', _boot_path)
    _mod = importlib.util.module_from_spec(_spec)
    sys.modules['bootstrap'] = _mod
    _spec.loader.exec_module(_mod)

import unittest
from app import app
from models.db import db

class TestAPIEndpoints(unittest.TestCase):

    def setUp(self):
        db.users.delete_one({'email': 'api.athlete@apexradar.io'})

    def tearDown(self):
        db.users.delete_one({'email': 'api.athlete@apexradar.io'})

    def _request(self, method, path, data=None, token=None):
        body_bytes = json.dumps(data).encode('utf-8') if data else b''
        headers = {
            'REQUEST_METHOD': method,
            'PATH_INFO': path,
            'CONTENT_TYPE': 'application/json',
            'CONTENT_LENGTH': str(len(body_bytes)),
            'wsgi.input': io.BytesIO(body_bytes)
        }
        if token:
            headers['HTTP_AUTHORIZATION'] = f'Bearer {token}'

        status_captured = []
        headers_captured = []

        def start_response(status, response_headers):
            status_captured.append(status)
            headers_captured.append(response_headers)

        body_iterable = app.wsgi_app(headers, start_response)
        raw_body = b''.join(body_iterable)
        status_code = int(status_captured[0].split()[0])
        try:
            json_body = json.loads(raw_body.decode('utf-8'))
        except Exception:
            json_body = raw_body.decode('utf-8')
        return status_code, json_body

    def test_01_health_and_index(self):
        status, body = self._request('GET', '/')
        self.assertEqual(status, 200)
        self.assertEqual(body['app'], 'Apex Radar API')
        self.assertIn("Talent is everywhere", body['tagline'])

        status, body = self._request('GET', '/api/health')
        self.assertEqual(status, 200)
        self.assertEqual(body['status'], 'healthy')
        self.assertEqual(body['database'], 'connected')

    def test_02_auth_and_assessment_api_flow(self):
        # 1. Register
        reg_payload = {
            'email': 'api.athlete@apexradar.io',
            'password': 'SpeedPassword2026!',
            'name': 'Taylor Quick',
            'age': 18,
            'gender': 'female',
            'height': 172.0,
            'sporting_background': 'Varsity gymnastics & sprinting'
        }
        status, reg_body = self._request('POST', '/api/auth/register', data=reg_payload)
        self.assertEqual(status, 201)
        self.assertIn('token', reg_body)
        token = reg_body['token']

        # 2. Login
        login_payload = {
            'email': 'api.athlete@apexradar.io',
            'password': 'SpeedPassword2026!'
        }
        status, login_body = self._request('POST', '/api/auth/login', data=login_payload)
        self.assertEqual(status, 200)
        self.assertIn('token', login_body)
        token = login_body['token']

        # 3. Get profile (/api/auth/me)
        status, me_body = self._request('GET', '/api/auth/me', token=token)
        self.assertEqual(status, 200)
        self.assertEqual(me_body['user']['name'], 'Taylor Quick')

        # 4. Submit Assessment
        assessment_payload = {
            'sprint_30m': 4.15,
            'broad_jump': 255.0,
            'shuttle_run': 4.80,
            'reaction_time': 205.0,
            'sit_and_reach': 28.0,      # High flexibility
            'endurance_run': 2500.0,
            'balance_test': 50.0,       # High balance
            'coordination_drill': 36.0  # High coordination
        }
        status, assess_body = self._request('POST', '/api/assessments', data=assessment_payload, token=token)
        self.assertEqual(status, 201)
        created_assessment = assess_body['assessment']
        assess_id = created_assessment['_id']
        self.assertIn('physical_profile', created_assessment)
        self.assertIn('recommendations', created_assessment)
        self.assertIn('ai_analysis', created_assessment)

        # 5. List Assessments
        status, list_body = self._request('GET', '/api/assessments', token=token)
        self.assertEqual(status, 200)
        self.assertEqual(list_body['count'], 1)

        # 6. Get Assessment By ID
        status, get_body = self._request('GET', f'/api/assessments/{assess_id}', token=token)
        self.assertEqual(status, 200)
        self.assertEqual(get_body['assessment']['_id'], assess_id)

        # 7. Get Latest Assessment
        status, latest_body = self._request('GET', '/api/assessments/latest', token=token)
        self.assertEqual(status, 200)
        self.assertEqual(latest_body['assessment']['_id'], assess_id)

        # 8. Get AI Analysis
        status, ai_body = self._request('GET', f'/api/ai/analyze/{assess_id}', token=token)
        self.assertEqual(status, 200)
        self.assertIn('athlete_summary', ai_body['analysis'])
        self.assertIn('strengths', ai_body['analysis'])
        self.assertIn('development_areas', ai_body['analysis'])
        self.assertIn('potential_sports', ai_body['analysis'])


if __name__ == '__main__':
    unittest.main()
