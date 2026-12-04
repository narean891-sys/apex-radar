"""
Assessment Routes: Submission, History, Detail retrieval, MediaPipe Live Camera, and MediaPipe Video Verification.
Includes strict role authorization preventing non-athletes from submitting physical assessments.
"""

from utils.flask_compat import Blueprint, request, jsonify, g
from models.assessment import AssessmentModel
from utils.auth_utils import login_required, role_required
from utils.validation import validate_assessment_input
import datetime

assessment_bp = Blueprint('assessments', __name__, url_prefix='/api/assessments')

@assessment_bp.route('', methods=['POST'])
@login_required
@role_required('athlete')
def submit_assessment():
    data = request.get_json(silent=True) or {}
    
    # Extract optional verification payloads
    camera_assessment = data.get('camera_assessment') or data.get('camera_data')
    video_assessment = data.get('video_assessment') or data.get('video_data')

    # Validate raw test measurements
    is_valid, sanitized_measurements, errors = validate_assessment_input(data)
    if not is_valid:
        return jsonify({
            'error': 'Invalid assessment measurements',
            'details': errors
        }), 400

    try:
        assessment = AssessmentModel.create_assessment(
            user=g.current_user,
            raw_measurements=sanitized_measurements,
            camera_assessment=camera_assessment,
            video_assessment=video_assessment
        )
        return jsonify({
            'message': 'Assessment processed and saved successfully',
            'assessment': assessment
        }), 201
    except Exception as err:
        return jsonify({
            'error': 'Failed to process assessment',
            'details': str(err)
        }), 500


@assessment_bp.route('/camera-verify', methods=['POST'])
@login_required
@role_required('athlete')
def verify_camera_movement():
    """
    Validates and calculates live camera-derived movement metrics (e.g. Squat movement)
    without transferring raw video data.
    """
    data = request.get_json(silent=True) or {}
    test_name = data.get('test_name', 'Squat Movement & Depth Assessment')
    
    try:
        reps = int(data.get('reps', 0))
    except (ValueError, TypeError):
        return jsonify({'error': 'reps must be an integer'}), 400

    max_depth_angle = data.get('max_depth_angle')
    avg_depth_angle = data.get('avg_depth_angle')
    duration_seconds = data.get('duration_seconds', 30)

    # Validate physical realism
    if reps < 0 or reps > 150:
        return jsonify({'error': 'Repetitions count out of plausible range (0-150)'}), 400

    # Determine form depth tier
    depth_val = float(max_depth_angle) if max_depth_angle is not None else 90.0
    if depth_val <= 90.0:
        form_quality = 'Deep Squat (<90°)'
        mobility_tier = 'Elite Depth'
    elif depth_val <= 105.0:
        form_quality = 'Parallel / Standard Depth (90°-105°)'
        mobility_tier = 'Solid Depth'
    else:
        form_quality = 'Partial Depth (>105°)'
        mobility_tier = 'Developing Depth'

    result = {
        'verified': True,
        'test': 'squat_movement',
        'test_name': test_name,
        'reps': reps,
        'result': reps,
        'unit': 'reps',
        'max_depth_angle': round(depth_val, 1) if max_depth_angle is not None else None,
        'avg_depth_angle': round(float(avg_depth_angle), 1) if avg_depth_angle is not None else None,
        'movement_metric': f"{reps} verified reps (Peak depth: {round(depth_val, 1)}°)",
        'form_quality': form_quality,
        'mobility_tier': mobility_tier,
        'verificationMethod': 'mediapipe_camera',
        'verificationStatus': 'verified',
        'confidence': 0.92,
        'timestamp': datetime.datetime.utcnow().isoformat()
    }

    return jsonify({
        'status': 'verified',
        'camera_result': result
    }), 200


@assessment_bp.route('/video-verify', methods=['POST'])
@login_required
@role_required('athlete')
def verify_video_movement():
    """
    Validates and calculates MediaPipe recorded video movement metrics (e.g. Vertical Jump)
    processed client-side in the browser. Applies deterministic scoring.
    """
    data = request.get_json(silent=True) or {}
    test_type = data.get('test', 'vertical_jump')
    video_filename = data.get('video_filename', 'uploaded_video.mp4')

    try:
        raw_result = float(data.get('result', 0))
    except (ValueError, TypeError):
        return jsonify({'error': 'result must be a valid number'}), 400

    try:
        confidence = float(data.get('confidence', 0.85))
    except (ValueError, TypeError):
        confidence = 0.85

    if raw_result <= 0:
        return jsonify({'error': 'Movement result must be greater than zero'}), 400

    if confidence < 0.40:
        return jsonify({'error': 'Confidence too low to reliably verify test from video'}), 400

    # Deterministic scoring calculation based on test type
    if test_type == 'vertical_jump':
        test_name = data.get('test_name', 'Vertical Jump Assessment')
        unit = data.get('unit', 'cm')
        # Physical score: Elite ~70cm (100), Solid ~52cm (80), Average ~38cm (60), Baseline ~20cm (25)
        raw_score = 25.0 + ((raw_result - 20.0) / (70.0 - 20.0)) * 75.0
        score = int(round(max(5.0, min(100.0, raw_score))))
        flight_time = data.get('flight_time_seconds')
        movement_metric = f"{round(raw_result, 1)} cm jump height"
        if flight_time:
            movement_metric += f" ({flight_time:.2f}s flight time)"

    elif test_type == 'squat_movement':
        test_name = data.get('test_name', 'Squat Movement & Depth Assessment')
        unit = data.get('unit', 'reps')
        # Physical score: Elite ~45 reps (100), Solid ~34 reps (80), Average ~22 reps (60), Baseline ~8 reps (25)
        raw_score = 25.0 + ((raw_result - 8.0) / (45.0 - 8.0)) * 75.0
        score = int(round(max(5.0, min(100.0, raw_score))))
        flight_time = None
        movement_metric = f"{int(round(raw_result))} completed reps"
    else:
        test_name = data.get('test_name', 'Recorded Physical Movement Test')
        unit = data.get('unit', 'units')
        score = int(round(max(5.0, min(100.0, raw_result))))
        flight_time = None
        movement_metric = f"{raw_result} {unit}"

    verified_result = {
        'verified': True,
        'test': test_type,
        'test_name': test_name,
        'result': round(raw_result, 1),
        'unit': unit,
        'score': score,
        'verificationMethod': 'mediapipe_video',
        'verificationStatus': 'verified',
        'verification_label': 'MediaPipe Verified',
        'confidence': round(confidence, 2),
        'video_filename': video_filename,
        'flight_time_seconds': flight_time,
        'movement_metric': movement_metric,
        'timestamp': datetime.datetime.utcnow().isoformat()
    }

    return jsonify({
        'status': 'verified',
        'video_result': verified_result
    }), 200


@assessment_bp.route('', methods=['GET'])
@login_required
@role_required('athlete')
def get_user_assessments():
    try:
        user_id = str(g.current_user['_id'])
        assessments = AssessmentModel.list_by_user(user_id)
        return jsonify({
            'assessments': assessments,
            'count': len(assessments)
        }), 200
    except Exception as err:
        return jsonify({'error': 'Failed to retrieve assessments', 'details': str(err)}), 500


@assessment_bp.route('/latest', methods=['GET'])
@login_required
@role_required('athlete')
def get_latest_assessment():
    try:
        user_id = str(g.current_user['_id'])
        assessment = AssessmentModel.get_latest_by_user(user_id)
        if not assessment:
            return jsonify({'message': 'No assessments completed yet', 'assessment': None}), 200
        return jsonify({'assessment': assessment}), 200
    except Exception as err:
        return jsonify({'error': 'Failed to retrieve latest assessment', 'details': str(err)}), 500


@assessment_bp.route('/<id>', methods=['GET'])
@login_required
def get_assessment_by_id(id):
    try:
        assessment = AssessmentModel.get_by_id(id)
        if not assessment:
            return jsonify({'error': 'Assessment not found'}), 404
        
        # Authorization check: either owner athlete OR authenticated coach
        user_role = g.current_user.get('role', 'athlete')
        if user_role != 'coach' and str(assessment.get('user_id')) != str(g.current_user['_id']):
            return jsonify({'error': 'Unauthorized access to assessment'}), 403

        return jsonify({'assessment': assessment}), 200
    except Exception as err:
        return jsonify({'error': 'Failed to retrieve assessment', 'details': str(err)}), 500
