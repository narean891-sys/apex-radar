"""
MediaPipe Video Upload Assessment & Movement Verification Tests
Tests client-side video verification endpoint, deterministic scoring integration,
verification labeling ('MediaPipe Verified', 'Live Camera / MediaPipe', 'Manually Entered'),
role isolation, and manual fallback stability.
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

class TestVideoAssessment(unittest.TestCase):
    def setUp(self):
        # Clean test accounts
        db.users.delete_one({'email': 'video.athlete@apexradar.io'})
        db.users.delete_one({'email': 'scout.sarah@trackleague.org'})

        # Register athlete user
        status, body = self._request('POST', '/api/auth/register', {
            'name': 'Video Test Athlete',
            'email': 'video.athlete@apexradar.io',
            'password': 'password123',
            'role': 'athlete',
            'age': 21,
            'gender': 'female',
            'height': 176.0,
            'sporting_background': 'Volleyball & Track'
        })
        self.athlete_data = body
        self.athlete_token = self.athlete_data['token']

        # Register coach user
        status, body = self._request('POST', '/api/auth/register', {
            'name': 'Coach Sarah Scout',
            'email': 'scout.sarah@trackleague.org',
            'password': 'password123',
            'role': 'coach',
            'sport': 'Volleyball & High Jump',
            'organization': 'Pacific Sports Institute',
            'coach_role': 'Talent Scout'
        })
        self.coach_data = body
        self.coach_token = self.coach_data['token']

    def tearDown(self):
        db.users.delete_one({'email': 'video.athlete@apexradar.io'})
        db.users.delete_one({'email': 'scout.sarah@trackleague.org'})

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

    def test_video_verify_vertical_jump_success(self):
        """Test POST /api/assessments/video-verify verifies Vertical Jump movement and calculates deterministic score"""
        status, body = self._request(
            'POST',
            '/api/assessments/video-verify',
            {
                'test': 'vertical_jump',
                'test_name': 'Vertical Jump Assessment',
                'result': 44.0,
                'unit': 'cm',
                'confidence': 0.89,
                'video_filename': 'vertical_jump_take1.mp4',
                'flight_time_seconds': 0.60
            },
            token=self.athlete_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(body['status'], 'verified')
        video_result = body['video_result']
        self.assertTrue(video_result['verified'])
        self.assertEqual(video_result['test'], 'vertical_jump')
        self.assertEqual(video_result['result'], 44.0)
        self.assertEqual(video_result['unit'], 'cm')
        self.assertEqual(video_result['verificationMethod'], 'mediapipe_video')
        self.assertEqual(video_result['verificationStatus'], 'verified')
        self.assertEqual(video_result['verification_label'], 'MediaPipe Verified')
        self.assertEqual(video_result['confidence'], 0.89)
        self.assertGreaterEqual(video_result['score'], 50)
        self.assertLessEqual(video_result['score'], 100)

    def test_video_verify_squat_movement_success(self):
        """Test POST /api/assessments/video-verify verifies Squat movement from recorded video"""
        status, body = self._request(
            'POST',
            '/api/assessments/video-verify',
            {
                'test': 'squat_movement',
                'test_name': 'Squat Movement & Depth Assessment',
                'result': 28,
                'unit': 'reps',
                'confidence': 0.92,
                'video_filename': 'squat_drill.webm'
            },
            token=self.athlete_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(body['status'], 'verified')
        self.assertEqual(body['video_result']['result'], 28)
        self.assertEqual(body['video_result']['unit'], 'reps')
        self.assertGreater(body['video_result']['score'], 0)

    def test_video_verify_validation_failures(self):
        """Test POST /api/assessments/video-verify rejects invalid results or low confidence"""
        # Zero or negative result
        status1, body1 = self._request(
            'POST',
            '/api/assessments/video-verify',
            {'test': 'vertical_jump', 'result': 0, 'confidence': 0.85},
            token=self.athlete_token
        )
        self.assertEqual(status1, 400)

        # Confidence too low
        status2, body2 = self._request(
            'POST',
            '/api/assessments/video-verify',
            {'test': 'vertical_jump', 'result': 42.0, 'confidence': 0.25},
            token=self.athlete_token
        )
        self.assertEqual(status2, 400)

    def test_coach_blocked_from_video_verify(self):
        """Test that coaches/scouts cannot submit video assessments for themselves"""
        status, body = self._request(
            'POST',
            '/api/assessments/video-verify',
            {'test': 'vertical_jump', 'result': 40, 'confidence': 0.88},
            token=self.coach_token
        )
        self.assertEqual(status, 403)

    def test_assessment_submission_with_video_verification(self):
        """Test submitting complete 8-dimension assessment with MediaPipe video verification"""
        payload = {
            'sprint_30m': 4.15,
            'broad_jump': 225, # explosive jump equivalent
            'shuttle_run': 4.80,
            'reaction_time': 210,
            'sit_and_reach': 22,
            'endurance_run': 2700,
            'balance_test': 45,
            'coordination_drill': 32,
            'video_assessment': {
                'verified': True,
                'test': 'vertical_jump',
                'test_name': 'Vertical Jump Assessment',
                'result': 44.0,
                'unit': 'cm',
                'score': 61,
                'confidence': 0.89,
                'video_filename': 'jump_video.mp4',
                'flight_time_seconds': 0.60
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

        # Verify video_assessment and labels
        self.assertIn('video_assessment', assessment)
        self.assertEqual(assessment['verification_method'], 'mediapipe_video')
        self.assertEqual(assessment['verification_label'], 'MediaPipe Verified')
        self.assertEqual(assessment['video_assessment']['result'], 44.0)

        # Verify physical performance scores calculated deterministically
        self.assertIn('physical_profile', assessment)
        self.assertGreater(assessment['physical_profile']['overall_score'], 0)

        # Check latest assessment endpoint returns video verification metadata
        status_latest, latest_body = self._request(
            'GET',
            '/api/assessments/latest',
            token=self.athlete_token
        )
        self.assertEqual(status_latest, 200)
        latest_doc = latest_body['assessment']
        self.assertEqual(latest_doc['verification_label'], 'MediaPipe Verified')
        self.assertIsNotNone(latest_doc['video_assessment'])

    def test_distinct_verification_labels_across_all_three_methods(self):
        """Test that all three assessment methods produce distinct and accurate labels"""
        base_measurements = {
            'sprint_30m': 4.20,
            'broad_jump': 240,
            'shuttle_run': 4.90,
            'reaction_time': 215,
            'sit_and_reach': 20,
            'endurance_run': 2600,
            'balance_test': 42,
            'coordination_drill': 30
        }

        # 1. Manual entry test
        s1, b1 = self._request('POST', '/api/assessments', base_measurements, token=self.athlete_token)
        self.assertEqual(s1, 201)
        self.assertEqual(b1['assessment']['verification_label'], 'Manually Entered')

        # 2. Live Camera test
        cam_payload = dict(base_measurements)
        cam_payload['camera_assessment'] = {
            'verified': True,
            'test_name': 'Squat Movement & Depth Assessment',
            'reps': 25,
            'max_depth_angle': 88.0
        }
        s2, b2 = self._request('POST', '/api/assessments', cam_payload, token=self.athlete_token)
        self.assertEqual(s2, 201)
        self.assertEqual(b2['assessment']['verification_label'], 'Live Camera / MediaPipe')

        # 3. Video Upload test
        vid_payload = dict(base_measurements)
        vid_payload['video_assessment'] = {
            'verified': True,
            'test': 'vertical_jump',
            'result': 48.0,
            'unit': 'cm',
            'score': 67,
            'confidence': 0.90
        }
        s3, b3 = self._request('POST', '/api/assessments', vid_payload, token=self.athlete_token)
        self.assertEqual(s3, 201)
        self.assertEqual(b3['assessment']['verification_label'], 'MediaPipe Verified')

    def test_coach_can_view_athlete_video_verified_dossier(self):
        """Test that coaches see MediaPipe Video verification details on athlete profile"""
        # Athlete submits video verified assessment
        self._request(
            'POST',
            '/api/assessments',
            {
                'sprint_30m': 3.90,
                'broad_jump': 285,
                'shuttle_run': 4.40,
                'reaction_time': 175,
                'sit_and_reach': 28,
                'endurance_run': 3200,
                'balance_test': 58,
                'coordination_drill': 40,
                'video_assessment': {
                    'verified': True,
                    'test': 'vertical_jump',
                    'test_name': 'Vertical Jump Assessment',
                    'result': 56.0,
                    'unit': 'cm',
                    'score': 79,
                    'confidence': 0.94,
                    'video_filename': 'national_trials_vj.mp4'
                }
            },
            token=self.athlete_token
        )

        athlete_id = str(self.athlete_data['user']['_id'])
        status, body = self._request(
            'GET',
            f'/api/coach/athletes/{athlete_id}',
            token=self.coach_token
        )
        self.assertEqual(status, 200)
        latest = body['latest_assessment']
        self.assertEqual(latest['verification_label'], 'MediaPipe Verified')
        self.assertIn('video_assessment', latest)
        self.assertEqual(latest['video_assessment']['result'], 56.0)

if __name__ == '__main__':
    unittest.main()
