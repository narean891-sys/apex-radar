"""
Complete End-to-End System Tests
Tests the full lifecycle: Registration, Login, Assessment, Scoring, Profiling,
AI Insights, Sports Matching, Authorization, and Security Isolation.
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

class TestCompleteSystemFlow(unittest.TestCase):

    def setUp(self):
        db.users.delete_one({'email': 'athlete.one@apexradar.io'})
        db.users.delete_one({'email': 'athlete.two@apexradar.io'})

    def tearDown(self):
        db.users.delete_one({'email': 'athlete.one@apexradar.io'})
        db.users.delete_one({'email': 'athlete.two@apexradar.io'})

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

    def test_01_registration_validation_rules(self):
        # Missing fields
        status, body = self._request('POST', '/api/auth/register', data={})
        self.assertEqual(status, 400)
        self.assertIn('Validation failed', body['error'])

        # Invalid Age (< 8 or > 99)
        status, body = self._request('POST', '/api/auth/register', data={
            'name': 'Kid', 'email': 'kid@test.io', 'password': 'pass', 'age': 5, 'height': 120, 'gender': 'male'
        })
        self.assertEqual(status, 400)

        # Invalid Height (< 90 or > 260)
        status, body = self._request('POST', '/api/auth/register', data={
            'name': 'Giant', 'email': 'giant@test.io', 'password': 'pass', 'age': 20, 'height': 350, 'gender': 'male'
        })
        self.assertEqual(status, 400)

    def test_02_unauthorized_access_protection(self):
        # Accessing assessments without token should return 401
        status, body = self._request('GET', '/api/assessments')
        self.assertEqual(status, 401)
        self.assertEqual(body['code'], 'UNAUTHORIZED')

        # Accessing with invalid token
        status, body = self._request('GET', '/api/assessments', token='invalid-fake-token-123')
        self.assertEqual(status, 401)

    def test_03_complete_athlete_journey(self):
        # 1. Register Athlete 1
        reg_payload = {
            'email': 'athlete.one@apexradar.io',
            'password': 'StrongPassword2026!',
            'name': 'Cameron Swift',
            'age': 21,
            'gender': 'female',
            'height': 176.0,
            'sporting_background': 'Collegiate club athletics'
        }
        status, reg_body = self._request('POST', '/api/auth/register', data=reg_payload)
        self.assertEqual(status, 201)
        token1 = reg_body['token']
        user1_id = reg_body['user']['_id']

        # 2. Verify Session (/api/auth/me)
        status, me_body = self._request('GET', '/api/auth/me', token=token1)
        self.assertEqual(status, 200)
        self.assertEqual(me_body['user']['email'], 'athlete.one@apexradar.io')

        # 3. Check Initial Empty Dashboard
        status, list_body = self._request('GET', '/api/assessments', token=token1)
        self.assertEqual(status, 200)
        self.assertEqual(list_body['count'], 0)

        # 4. Submit Physical Assessment (Sprint & Explosive Jumper Profile)
        assessment_input = {
            'sprint_30m': 3.95,       # Fast speed
            'broad_jump': 282.0,      # High explosive power
            'shuttle_run': 4.60,      # Agile
            'reaction_time': 185.0,   # Quick reaction
            'sit_and_reach': 24.0,    # Good flexibility
            'endurance_run': 2600.0,  # Solid endurance
            'balance_test': 48.0,     # Strong balance
            'coordination_drill': 38.0# Good coordination
        }
        status, assess_body = self._request('POST', '/api/assessments', data=assessment_input, token=token1)
        self.assertEqual(status, 201)
        assessment = assess_body['assessment']
        assess_id = assessment['_id']

        # 5. Verify Normalized Performance Scores
        scores = assessment['physical_profile']['scores']
        self.assertGreater(scores['speed'], 85)
        self.assertGreater(scores['explosive_power'], 85)
        self.assertGreaterEqual(assessment['physical_profile']['overall_score'], 75)

        # 6. Verify Sports Recommendations
        recs = assessment['recommendations']
        self.assertGreater(len(recs), 5)
        top_sport = recs[0]
        self.assertIn(top_sport['sport_id'], ['sprinting', 'long_jump'])
        self.assertIn('Track', top_sport['category'])
        self.assertGreaterEqual(top_sport['match_score'], 80)

        # 7. Verify AI Analysis Structure & Disclaimers
        ai = assessment['ai_analysis']
        self.assertIn('athlete_summary', ai)
        self.assertIn('strengths', ai)
        self.assertIn('development_areas', ai)
        self.assertIn('potential_sports', ai)
        self.assertIn('disclaimer', ai)
        self.assertIn('not guarantee', ai['disclaimer'].lower())

        # 8. Query History and Latest
        status, latest_body = self._request('GET', '/api/assessments/latest', token=token1)
        self.assertEqual(status, 200)
        self.assertEqual(latest_body['assessment']['_id'], assess_id)

        # 9. Verify Multi-User Security Isolation
        # Register Athlete 2
        reg2_payload = {
            'email': 'athlete.two@apexradar.io',
            'password': 'PasswordTwo2026!',
            'name': 'Morgan Endurance',
            'age': 24,
            'gender': 'male',
            'height': 180.0
        }
        status, reg2_body = self._request('POST', '/api/auth/register', data=reg2_payload)
        self.assertEqual(status, 201)
        token2 = reg2_body['token']

        # Athlete 2 should NOT be allowed to access Athlete 1's assessment
        status, unauthorized_body = self._request('GET', f'/api/assessments/{assess_id}', token=token2)
        self.assertEqual(status, 403)

        # Athlete 2's dashboard should be empty
        status, a2_list = self._request('GET', '/api/assessments', token=token2)
        self.assertEqual(status, 200)
        self.assertEqual(a2_list['count'], 0)

        # 10. Re-login Athlete 1 and Verify Data
        login_payload = {
            'email': 'athlete.one@apexradar.io',
            'password': 'StrongPassword2026!'
        }
        status, login_res = self._request('POST', '/api/auth/login', data=login_payload)
        self.assertEqual(status, 200)
        relogin_token = login_res['token']

        status, fetched_history = self._request('GET', '/api/assessments', token=relogin_token)
        self.assertEqual(status, 200)
        self.assertEqual(fetched_history['count'], 1)
        self.assertEqual(fetched_history['assessments'][0]['_id'], assess_id)


if __name__ == '__main__':
    unittest.main()
