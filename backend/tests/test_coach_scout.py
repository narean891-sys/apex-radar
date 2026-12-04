"""
Tests for Multi-Role Support (Athlete vs Coach/Scout) and RBAC Security.
Verifies registration, role enforcement, scouting discovery, filtering, shortlisting, and connection inquiries.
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
from models.user import UserModel
from models.assessment import AssessmentModel

class TestCoachScoutRoles(unittest.TestCase):

    def setUp(self):
        # Clean test accounts
        db.users.delete_one({'email': 'sprinter.test@apex.io'})
        db.users.delete_one({'email': 'marathon.test@apex.io'})
        db.users.delete_one({'email': 'coach.carter@scout.io'})
        # Clean connections for tests
        for conn in db.connections.find():
            if conn.get('contact_email') == 'coach.carter@scout.io':
                db.connections.delete_one({'_id': conn['_id']})

    def tearDown(self):
        db.users.delete_one({'email': 'sprinter.test@apex.io'})
        db.users.delete_one({'email': 'marathon.test@apex.io'})
        db.users.delete_one({'email': 'coach.carter@scout.io'})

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

    def test_01_role_registration_validation(self):
        # Register Athlete with valid fields
        status, res = self._request('POST', '/api/auth/register', data={
            'email': 'sprinter.test@apex.io',
            'password': 'Password123!',
            'name': 'Dash Sprint',
            'role': 'athlete',
            'age': 18,
            'gender': 'male',
            'height': 185.0
        })
        self.assertEqual(status, 201)
        self.assertEqual(res['user']['role'], 'athlete')

        # Register Coach with missing organization or sport
        status, res = self._request('POST', '/api/auth/register', data={
            'email': 'bad.coach@scout.io',
            'password': 'Password123!',
            'name': 'Coach Bad',
            'role': 'coach'
            # Missing sport and organization
        })
        self.assertEqual(status, 400)
        self.assertIn('sport/event focus', ' '.join(res['details']).lower())

        # Register Coach with valid fields
        status, res = self._request('POST', '/api/auth/register', data={
            'email': 'coach.carter@scout.io',
            'password': 'CoachPassword2026!',
            'name': 'Coach Carter',
            'role': 'coach',
            'sport': 'Track & Field',
            'organization': 'Apex National Academy',
            'coach_role': 'Head Talent Scout'
        })
        self.assertEqual(status, 201)
        self.assertEqual(res['user']['role'], 'coach')
        self.assertEqual(res['user']['organization'], 'Apex National Academy')

    def test_02_rbac_authorization_barriers(self):
        # Create Athlete and Coach
        _, athlete_res = self._request('POST', '/api/auth/register', data={
            'email': 'sprinter.test@apex.io', 'password': 'Pass123!', 'name': 'Dash', 'role': 'athlete', 'age': 19, 'gender': 'male', 'height': 180
        })
        athlete_token = athlete_res['token']

        _, coach_res = self._request('POST', '/api/auth/register', data={
            'email': 'coach.carter@scout.io', 'password': 'Pass123!', 'name': 'Coach C', 'role': 'coach', 'sport': 'Track', 'organization': 'Academy', 'coach_role': 'Scout'
        })
        coach_token = coach_res['token']

        # Barrier 1: Coach CANNOT submit athlete assessments
        status, res = self._request('POST', '/api/assessments', data={
            'sprint_30m': 4.1, 'broad_jump': 260, 'shuttle_run': 4.8, 'reaction_time': 210,
            'sit_and_reach': 20, 'endurance_run': 2600, 'balance_test': 40, 'coordination_drill': 30
        }, token=coach_token)
        self.assertEqual(status, 403)
        self.assertEqual(res['code'], 'FORBIDDEN')

        # Barrier 2: Athlete CANNOT access coach discovery
        status, res = self._request('GET', '/api/coach/athletes', token=athlete_token)
        self.assertEqual(status, 403)
        self.assertEqual(res['code'], 'FORBIDDEN')

        # Barrier 3: Athlete CANNOT access coach shortlist
        status, res = self._request('GET', '/api/coach/shortlist', token=athlete_token)
        self.assertEqual(status, 403)

        # Barrier 4: Athlete CANNOT send coach connection requests
        status, res = self._request('POST', f'/api/coach/connect/u123', data={'message': 'hello'}, token=athlete_token)
        self.assertEqual(status, 403)

    def test_03_discovery_filtering_shortlist_and_connect(self):
        # 1. Register Athlete 1 (Sprinter profile)
        _, a1_res = self._request('POST', '/api/auth/register', data={
            'email': 'sprinter.test@apex.io', 'password': 'Pass123!', 'name': 'Flash Gordon', 'role': 'athlete', 'age': 18, 'gender': 'male', 'height': 182
        })
        a1_token = a1_res['token']
        a1_id = a1_res['user']['_id']

        # Athlete 1 takes assessment: Elite speed & power
        self._request('POST', '/api/assessments', data={
            'sprint_30m': 3.85, 'broad_jump': 285.0, 'shuttle_run': 4.5, 'reaction_time': 180,
            'sit_and_reach': 15.0, 'endurance_run': 2100.0, 'balance_test': 35.0, 'coordination_drill': 28.0
        }, token=a1_token)

        # 2. Register Athlete 2 (Endurance Runner profile)
        _, a2_res = self._request('POST', '/api/auth/register', data={
            'email': 'marathon.test@apex.io', 'password': 'Pass123!', 'name': 'Eliud Miles', 'role': 'athlete', 'age': 22, 'gender': 'male', 'height': 175
        })
        a2_token = a2_res['token']
        a2_id = a2_res['user']['_id']

        # Athlete 2 takes assessment: Elite endurance
        self._request('POST', '/api/assessments', data={
            'sprint_30m': 5.20, 'broad_jump': 180.0, 'shuttle_run': 5.5, 'reaction_time': 280,
            'sit_and_reach': 20.0, 'endurance_run': 3450.0, 'balance_test': 50.0, 'coordination_drill': 30.0
        }, token=a2_token)

        # 3. Register Coach
        _, coach_res = self._request('POST', '/api/auth/register', data={
            'email': 'coach.carter@scout.io', 'password': 'Pass123!', 'name': 'Coach Carter', 'role': 'coach', 'sport': 'Track Sprinting', 'organization': 'National Olympic Center', 'coach_role': 'Head Scout'
        })
        coach_token = coach_res['token']

        # 4. Coach searches all athletes
        status, list_all = self._request('GET', '/api/coach/athletes', token=coach_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(list_all['total_count'], 2)

        # 5. Filter by Min Speed = 85 (Should match Flash Gordon, exclude Eliud Miles)
        status, speed_filter = self._request('GET', '/api/coach/athletes?min_speed=85', token=coach_token)
        self.assertEqual(status, 200)
        matched_ids = [a['athlete_id'] for a in speed_filter['athletes']]
        self.assertIn(a1_id, matched_ids)
        self.assertNotIn(a2_id, matched_ids)

        # 6. Filter by Min Endurance = 85 (Should match Eliud Miles, exclude Flash Gordon)
        status, endur_filter = self._request('GET', '/api/coach/athletes?min_endurance=85', token=coach_token)
        self.assertEqual(status, 200)
        matched_endur = [a['athlete_id'] for a in endur_filter['athletes']]
        self.assertIn(a2_id, matched_endur)
        self.assertNotIn(a1_id, matched_endur)

        # 7. Shortlist Athlete 1
        status, sl_res = self._request('POST', f'/api/coach/shortlist/{a1_id}', token=coach_token)
        self.assertEqual(status, 200)
        self.assertTrue(sl_res['is_shortlisted'])

        # Query shortlist
        status, sl_get = self._request('GET', '/api/coach/shortlist', token=coach_token)
        self.assertEqual(status, 200)
        self.assertEqual(sl_get['count'], 1)
        self.assertEqual(sl_get['shortlist'][0]['athlete_id'], a1_id)

        # 8. Send Connection / Recruitment Inquiry to Athlete 1
        conn_payload = {
            'inquiry_type': 'Trial Invitation',
            'message': 'We observed your 90+ speed and explosive power scores. We would like to invite you for national varsity sprint trials.',
            'contact_email': 'coach.carter@scout.io'
        }
        status, conn_res = self._request('POST', f'/api/coach/connect/{a1_id}', data=conn_payload, token=coach_token)
        self.assertEqual(status, 201)
        self.assertIn('connection', conn_res)
        self.assertEqual(conn_res['connection']['athlete_id'], a1_id)
        self.assertEqual(conn_res['connection']['coach_name'], 'Coach Carter')

        # 9. List Coach Inquiries
        status, my_conns = self._request('GET', '/api/coach/connections', token=coach_token)
        self.assertEqual(status, 200)
        self.assertEqual(my_conns['count'], 1)
        self.assertEqual(my_conns['connections'][0]['inquiry_type'], 'Trial Invitation')


if __name__ == '__main__':
    unittest.main()
