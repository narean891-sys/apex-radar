"""
MediaPipe Camera Assessment & Computer Vision Integration Tests
Tests camera movement verification, payload persistence, role barriers, and fallback behavior.
"""

import sys
import os
import json
import io
import importlib.util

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

class TestCameraAssessment(unittest.TestCase):
    def setUp(self):
        # Clean test accounts
        db.users.delete_one({'email': 'camera.athlete@apexradar.io'})
        db.users.delete_one({'email': 'marcus.vance@trackacademy.org'})

        # Register athlete user
        status, body = self._request('POST', '/api/auth/register', {
            'name': 'Camera Sprint Test Athlete',
            'email': 'camera.athlete@apexradar.io',
            'password': 'password123',
            'role': 'athlete',
            'age': 20,
            'gender': 'male',
            'height': 184.0,
            'sporting_background': 'Athletics & Plyometrics'
        })
        self.athlete_data = body
        self.athlete_token = self.athlete_data['token']

        # Register coach user
        status, body = self._request('POST', '/api/auth/register', {
            'name': 'Coach Marcus Vance',
            'email': 'marcus.vance@trackacademy.org',
            'password': 'password123',
            'role': 'coach',
            'sport': 'Track Sprinting',
            'organization': 'Apex Track Academy',
            'coach_role': 'Head Coach'
        })
        self.coach_data = body
        self.coach_token = self.coach_data['token']

    def tearDown(self):
        db.users.delete_one({'email': 'camera.athlete@apexradar.io'})
        db.users.delete_one({'email': 'marcus.vance@trackacademy.org'})

    def _request(self, method, path, data=None, token=None):
        body_bytes = json.dumps(data).encode('utf-8') if data is not None else b''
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
        def start_response(status, response_headers):
            status_captured.append(status)

        response_iterable = app.wsgi_app(headers, start_response)
        response_body = b''.join(response_iterable).decode('utf-8')
        try:
            parsed_json = json.loads(response_body)
        except Exception:
            parsed_json = response_body

        status_code = int(status_captured[0].split()[0])
        return status_code, parsed_json

    def test_camera_verify_endpoint_success(self):
        """Test POST /api/assessments/camera-verify calculates and validates camera metrics"""
        status, body = self._request(
            'POST',
            '/api/assessments/camera-verify',
            {
                'test_name': 'Squat Movement & Depth Assessment',
                'reps': 24,
                'max_depth_angle': 88.5,
                'avg_depth_angle': 94.2,
                'duration_seconds': 30
            },
            token=self.athlete_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(body['status'], 'verified')
        cam_result = body['camera_result']
        self.assertTrue(cam_result['verified'])
        self.assertEqual(cam_result['reps'], 24)
        self.assertEqual(cam_result['max_depth_angle'], 88.5)
        self.assertEqual(cam_result['mobility_tier'], 'Elite Depth')
        self.assertIn('24 verified reps', cam_result['movement_metric'])

    def test_camera_verify_validation_failures(self):
        """Test POST /api/assessments/camera-verify rejects invalid inputs"""
        # Negative reps
        status1, body1 = self._request(
            'POST',
            '/api/assessments/camera-verify',
            {'reps': -5},
            token=self.athlete_token
        )
        self.assertEqual(status1, 400)

        # Implausibly high reps (>150)
        status2, body2 = self._request(
            'POST',
            '/api/assessments/camera-verify',
            {'reps': 500},
            token=self.athlete_token
        )
        self.assertEqual(status2, 400)

    def test_coach_blocked_from_camera_verify(self):
        """Test coaches cannot invoke camera movement verification"""
        status, body = self._request(
            'POST',
            '/api/assessments/camera-verify',
            {'reps': 20, 'max_depth_angle': 90},
            token=self.coach_token
        )
        self.assertEqual(status, 403)

    def test_assessment_submission_with_camera_verification(self):
        """Test submitting complete assessment containing MediaPipe camera verification"""
        payload = {
            'sprint_30m': 4.10,
            'broad_jump': 265,
            'shuttle_run': 4.75,
            'reaction_time': 210,
            'sit_and_reach': 22,
            'endurance_run': 2750,
            'balance_test': 45,
            'coordination_drill': 24, # from camera squat reps
            'camera_assessment': {
                'verified': True,
                'test_name': 'Squat Movement & Depth Assessment',
                'reps': 24,
                'max_depth_angle': 88.5,
                'avg_depth_angle': 94.2,
                'movement_metric': '24 verified reps (88.5° peak depth)',
                'form_quality': 'Deep Squat (<90°)'
            }
        }

        status, body = self._request(
            'POST',
            '/api/assessments',
            payload,
            token=self.athlete_token
        )
        self.assertEqual(status, 201)
        assessment = body['assessment']

        # Verify camera_assessment was persisted
        self.assertIn('camera_assessment', assessment)
        self.assertTrue(assessment['camera_assessment']['verified'])
        self.assertEqual(assessment['camera_assessment']['reps'], 24)
        self.assertEqual(assessment['camera_assessment']['max_depth_angle'], 88.5)

        # Verify existing physical performance profile and scores are intact
        self.assertIn('physical_profile', assessment)
        scores = assessment['physical_profile']['scores']
        self.assertGreater(scores['coordination'], 50)
        self.assertGreater(assessment['physical_profile']['overall_score'], 0)

        # Verify latest assessment retrieval includes camera data
        status_latest, latest_body = self._request(
            'GET',
            '/api/assessments/latest',
            token=self.athlete_token
        )
        self.assertEqual(status_latest, 200)
        self.assertIsNotNone(latest_body['assessment']['camera_assessment'])

    def test_manual_fallback_without_camera_remains_functional(self):
        """Test that submitting purely manual assessments without camera data works seamlessly"""
        payload = {
            'sprint_30m': 4.30,
            'broad_jump': 240,
            'shuttle_run': 5.00,
            'reaction_time': 230,
            'sit_and_reach': 18,
            'endurance_run': 2500,
            'balance_test': 38,
            'coordination_drill': 28
        }
        status, body = self._request(
            'POST',
            '/api/assessments',
            payload,
            token=self.athlete_token
        )
        self.assertEqual(status, 201)
        assessment = body['assessment']
        self.assertNotIn('camera_assessment', assessment)
        self.assertIn('overall_score', assessment['physical_profile'])

    def test_coach_can_view_athlete_camera_verified_profile(self):
        """Test coach discovery retrieves athlete profile with camera verification status"""
        # Athlete submits camera verified assessment
        self._request(
            'POST',
            '/api/assessments',
            {
                'sprint_30m': 3.95,
                'broad_jump': 280,
                'shuttle_run': 4.50,
                'reaction_time': 185,
                'sit_and_reach': 25,
                'endurance_run': 3100,
                'balance_test': 55,
                'coordination_drill': 36,
                'camera_assessment': {
                    'verified': True,
                    'test_name': 'Squat Movement & Depth Assessment',
                    'reps': 36,
                    'max_depth_angle': 85.0
                }
            },
            token=self.athlete_token
        )

        # Coach views athlete details
        athlete_id = str(self.athlete_data['user']['_id'])
        status, body = self._request(
            'GET',
            f'/api/coach/athletes/{athlete_id}',
            token=self.coach_token
        )
        self.assertEqual(status, 200)
        latest_assess = body['latest_assessment']
        self.assertIsNotNone(latest_assess)
        self.assertIn('camera_assessment', latest_assess)
        self.assertTrue(latest_assess['camera_assessment']['verified'])

if __name__ == '__main__':
    unittest.main()
