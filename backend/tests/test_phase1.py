"""
Phase 1 Foundation and Core Engine Verification Tests
Runs automated checks on config, database, auth, scoring, recommendations, and assessment storage.
"""

import sys
import os
import importlib.util

# Ensure bootstrap is loaded directly by path to activate DirectPathFinder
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
from config.config import config
from models.db import db
from models.user import UserModel
from models.assessment import AssessmentModel
from utils.auth_utils import hash_password, verify_password, create_jwt_token, decode_jwt_token
from utils.validation import validate_registration_input, validate_assessment_input
from services.scoring_service import compute_physical_profile
from services.recommendation_service import generate_sports_recommendations
from services.ai_service import generate_ai_analysis

class TestPhase1Foundation(unittest.TestCase):

    def setUp(self):
        # Clear test data from local test DB
        db.users.delete_one({'email': 'runner.test@apexradar.io'})

    def tearDown(self):
        db.users.delete_one({'email': 'runner.test@apexradar.io'})

    def test_01_config_loaded(self):
        self.assertIsNotNone(config.SECRET_KEY)
        self.assertIsNotNone(config.JWT_SECRET)
        self.assertGreater(config.PORT, 0)

    def test_02_password_hashing_and_jwt(self):
        raw_pass = "SprintFast!2026"
        hashed = hash_password(raw_pass)
        self.assertTrue(verify_password(hashed, raw_pass))
        self.assertFalse(verify_password(hashed, "WrongPass"))

        token = create_jwt_token({'user_id': 'u-99', 'email': 'speed@apex.io'})
        decoded = decode_jwt_token(token)
        self.assertEqual(decoded['user_id'], 'u-99')
        self.assertEqual(decoded['email'], 'speed@apex.io')

    def test_03_registration_validation(self):
        # Invalid email
        errors = validate_registration_input({
            'email': 'bademail',
            'password': '123',
            'name': 'A',
            'age': 3,
            'gender': 'alien',
            'height': 50
        })
        self.assertGreater(len(errors), 3)

        # Valid input
        errors_valid = validate_registration_input({
            'email': 'runner.test@apexradar.io',
            'password': 'SecurePass2026!',
            'name': 'Jordan Sprint',
            'age': 19,
            'gender': 'male',
            'height': 182.5,
            'sporting_background': 'High school varsity track'
        })
        self.assertEqual(len(errors_valid), 0)

    def test_04_user_creation_and_retrieval(self):
        user = UserModel.create_user(
            email='runner.test@apexradar.io',
            password='SecurePass2026!',
            name='Jordan Sprint',
            age=19,
            gender='male',
            height=182.5,
            sporting_background='High school track'
        )
        self.assertIn('_id', user)
        self.assertEqual(user['name'], 'Jordan Sprint')
        self.assertNotIn('password_hash', user)

        found = UserModel.get_by_email('runner.test@apexradar.io')
        self.assertIsNotNone(found)
        self.assertEqual(found['age'], 19)

    def test_05_assessment_input_validation(self):
        # Negative / out-of-range measurements
        is_valid, _, errors = validate_assessment_input({
            'sprint_30m': -1.0,
            'broad_jump': 900.0,
            'shuttle_run': 1.0,
            'reaction_time': 50.0,
            'sit_and_reach': 100.0,
            'endurance_run': 50.0,
            'balance_test': -5.0,
            'coordination_drill': 200.0
        })
        self.assertFalse(is_valid)
        self.assertEqual(len(errors), 8)

        # Valid measurements (A speed & explosive power athlete)
        valid_input = {
            'sprint_30m': 4.10,        # Fast
            'broad_jump': 265.0,       # High power
            'shuttle_run': 4.75,       # Agile
            'reaction_time': 210.0,    # Quick reaction
            'sit_and_reach': 18.0,     # Moderate flexibility
            'endurance_run': 2600.0,   # Moderate endurance
            'balance_test': 42.0,      # Good balance
            'coordination_drill': 32.0 # Solid coordination
        }
        is_valid, sanitized, errors = validate_assessment_input(valid_input)
        self.assertTrue(is_valid)
        self.assertEqual(len(errors), 0)
        self.assertEqual(sanitized['sprint_30m'], 4.10)

    def test_06_scoring_engine(self):
        measurements = {
            'sprint_30m': 4.10,
            'broad_jump': 265.0,
            'shuttle_run': 4.75,
            'reaction_time': 210.0,
            'sit_and_reach': 18.0,
            'endurance_run': 2600.0,
            'balance_test': 42.0,
            'coordination_drill': 32.0
        }
        profile = compute_physical_profile(measurements)
        scores = profile['scores']

        self.assertIn('speed', scores)
        self.assertIn('explosive_power', scores)
        self.assertIn('agility', scores)
        self.assertIn('reaction_time', scores)
        self.assertIn('flexibility', scores)
        self.assertIn('endurance', scores)
        self.assertIn('balance', scores)
        self.assertIn('coordination', scores)

        for metric, score in scores.items():
            self.assertGreaterEqual(score, 0)
            self.assertLessEqual(score, 100)

        # Speed and Power should be high
        self.assertGreater(scores['speed'], 80)
        self.assertGreater(scores['explosive_power'], 80)
        self.assertGreaterEqual(len(profile['strongest_abilities']), 3)
        self.assertGreaterEqual(len(profile['development_areas']), 3)
        self.assertIn('disclaimer', profile)

    def test_07_recommendations_and_ai_synthesis(self):
        measurements = {
            'sprint_30m': 3.90,       # Elite speed
            'broad_jump': 280.0,      # Elite power
            'shuttle_run': 4.50,
            'reaction_time': 180.0,
            'sit_and_reach': 15.0,
            'endurance_run': 2200.0,
            'balance_test': 35.0,
            'coordination_drill': 28.0
        }
        profile = compute_physical_profile(measurements)
        recs = generate_sports_recommendations(profile['scores'])

        self.assertGreater(len(recs), 5)
        top_sport = recs[0]
        # Top sport should be Track Sprinting or Long Jump given high speed & power
        self.assertIn(top_sport['sport_id'], ['sprinting', 'long_jump'])
        self.assertGreaterEqual(top_sport['match_score'], 80)

        # Test AI Analysis
        athlete_info = {'name': 'Jordan Sprint', 'age': 19, 'gender': 'male'}
        ai_result = generate_ai_analysis(athlete_info, profile, recs)
        self.assertIn('athlete_summary', ai_result)
        self.assertIn('strengths', ai_result)
        self.assertIn('development_areas', ai_result)
        self.assertIn('potential_sports', ai_result)
        self.assertIn('disclaimer', ai_result)

    def test_08_end_to_end_assessment_workflow(self):
        # 1. Create athlete
        user = UserModel.create_user(
            email='runner.test@apexradar.io',
            password='SecurePass2026!',
            name='Jordan Sprint',
            age=19,
            gender='male',
            height=182.5
        )

        # 2. Process and save assessment
        test_inputs = {
            'sprint_30m': 4.05,
            'broad_jump': 270.0,
            'shuttle_run': 4.70,
            'reaction_time': 195.0,
            'sit_and_reach': 20.0,
            'endurance_run': 2700.0,
            'balance_test': 45.0,
            'coordination_drill': 33.0
        }
        assessment = AssessmentModel.create_assessment(user, test_inputs)

        self.assertIn('_id', assessment)
        self.assertEqual(assessment['athlete_name'], 'Jordan Sprint')
        self.assertIn('physical_profile', assessment)
        self.assertIn('recommendations', assessment)
        self.assertIn('ai_analysis', assessment)

        # 3. Retrieve assessment by ID
        fetched = AssessmentModel.get_by_id(assessment['_id'])
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched['user_id'], str(user['_id']))

        # 4. List user assessments
        user_assessments = AssessmentModel.list_by_user(user['_id'])
        self.assertEqual(len(user_assessments), 1)

        # 5. Fetch latest
        latest = AssessmentModel.get_latest_by_user(user['_id'])
        self.assertEqual(latest['_id'], assessment['_id'])


if __name__ == '__main__':
    unittest.main()
