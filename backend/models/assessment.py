"""
Assessment Data Model
Manages physical assessments, test submissions, scoring persistence,
MediaPipe camera and video verification details, and historical queries for athletes.
"""

import datetime
from models.db import db
from services.scoring_service import compute_physical_profile
from services.recommendation_service import generate_sports_recommendations
from services.ai_service import generate_ai_analysis

class AssessmentModel:
    @staticmethod
    def create_assessment(user: dict, raw_measurements: dict, camera_assessment: dict = None, video_assessment: dict = None):
        """
        Processes an assessment: validates raw inputs, computes normalized scores,
        runs the recommendation engine, invokes AI analysis, attaches camera/video verification,
        and persists the record.
        """
        # 1. Compute physical performance profile
        physical_profile = compute_physical_profile(raw_measurements)

        # 2. Generate sports recommendations
        recommendations = generate_sports_recommendations(physical_profile['scores'])

        # 3. Generate AI narrative analysis
        athlete_info = {
            'name': user.get('name', 'Athlete'),
            'age': user.get('age', 18),
            'gender': user.get('gender', 'unknown'),
            'height': user.get('height', 175),
            'sporting_background': user.get('sporting_background', 'None'),
        }
        ai_analysis = generate_ai_analysis(athlete_info, physical_profile, recommendations)

        # 4. Construct complete assessment document
        assessment_doc = {
            'user_id': str(user['_id']),
            'athlete_name': user.get('name'),
            'athlete_age': user.get('age'),
            'athlete_gender': user.get('gender'),
            'athlete_height': user.get('height'),
            'raw_measurements': raw_measurements,
            'physical_profile': physical_profile,
            'recommendations': recommendations,
            'ai_analysis': ai_analysis,
            'created_at': datetime.datetime.utcnow().isoformat(),
        }

        # 5. Attach verification metadata based on assessment method
        if video_assessment:
            assessment_doc['verification_method'] = 'mediapipe_video'
            assessment_doc['verification_status'] = 'verified'
            assessment_doc['verification_label'] = 'MediaPipe Verified'
            assessment_doc['video_assessment'] = {
                'verified': True,
                'test': video_assessment.get('test', 'vertical_jump'),
                'test_name': video_assessment.get('test_name', 'Vertical Jump Assessment'),
                'result': float(video_assessment.get('result', 0)),
                'unit': str(video_assessment.get('unit', 'cm')),
                'score': int(video_assessment.get('score', 0)),
                'verificationMethod': 'mediapipe_video',
                'verificationStatus': 'verified',
                'confidence': float(video_assessment.get('confidence', 0.89)),
                'video_filename': str(video_assessment.get('video_filename', 'uploaded_video.mp4')),
                'flight_time_seconds': video_assessment.get('flight_time_seconds'),
                'timestamp': video_assessment.get('timestamp', datetime.datetime.utcnow().isoformat())
            }
        elif camera_assessment:
            assessment_doc['verification_method'] = 'mediapipe_camera'
            assessment_doc['verification_status'] = 'verified'
            assessment_doc['verification_label'] = 'Live Camera / MediaPipe'
            assessment_doc['camera_assessment'] = {
                'verified': True,
                'test': camera_assessment.get('test', 'squat_movement'),
                'test_name': camera_assessment.get('test_name', 'Squat Movement & Depth Assessment'),
                'reps': camera_assessment.get('reps', 0),
                'result': camera_assessment.get('reps', 0),
                'unit': 'reps',
                'max_depth_angle': camera_assessment.get('max_depth_angle'),
                'avg_depth_angle': camera_assessment.get('avg_depth_angle'),
                'movement_metric': camera_assessment.get('movement_metric', f"{camera_assessment.get('reps', 0)} reps"),
                'form_quality': camera_assessment.get('form_quality', 'Full Depth'),
                'verificationMethod': 'mediapipe_camera',
                'verificationStatus': 'verified',
                'confidence': float(camera_assessment.get('confidence', 0.92)),
                'timestamp': camera_assessment.get('timestamp', datetime.datetime.utcnow().isoformat())
            }
        else:
            assessment_doc['verification_method'] = 'manual'
            assessment_doc['verification_status'] = 'unverified'
            assessment_doc['verification_label'] = 'Manually Entered'

        # 6. Insert into assessments collection
        res = db.assessments.insert_one(assessment_doc)
        assessment_doc['_id'] = res.inserted_id

        # Update athlete latest assessment pointer and score
        db.users.update_one(
            {'_id': str(user['_id'])},
            {'$set': {
                'latest_assessment_id': str(res.inserted_id),
                'latest_overall_score': physical_profile['overall_score'],
                'latest_verification_method': assessment_doc['verification_method'],
                'latest_verification_label': assessment_doc['verification_label']
            }}
        )

        return assessment_doc

    @staticmethod
    def get_by_id(assessment_id: str):
        return db.assessments.find_one({'_id': str(assessment_id)})

    @staticmethod
    def list_by_user(user_id: str):
        return db.assessments.find(
            {'user_id': str(user_id)},
            sort=[('created_at', -1)]
        )

    @staticmethod
    def get_latest_by_user(user_id: str):
        results = AssessmentModel.list_by_user(user_id)
        return results[0] if results else None
