"""
AI Analysis Routes: Deep insight generation on physical performance profiles.
"""

from utils.flask_compat import Blueprint, jsonify, g
from models.assessment import AssessmentModel
from utils.auth_utils import login_required
from services.ai_service import generate_ai_analysis

ai_bp = Blueprint('ai', __name__, url_prefix='/api/ai')

@ai_bp.route('/analyze/<id>', methods=['GET'])
@login_required
def get_assessment_analysis(id):
    try:
        assessment = AssessmentModel.get_by_id(id)
        if not assessment:
            return jsonify({'error': 'Assessment not found'}), 404
        
        # Verify ownership
        if str(assessment.get('user_id')) != str(g.current_user['_id']):
            return jsonify({'error': 'Unauthorized access to assessment'}), 403

        # If already cached on the assessment, return it
        if assessment.get('ai_analysis'):
            return jsonify({'analysis': assessment['ai_analysis']}), 200

        # Otherwise regenerate dynamically
        athlete_info = {
            'name': assessment.get('athlete_name', 'Athlete'),
            'age': assessment.get('athlete_age', 18),
            'gender': assessment.get('athlete_gender', 'unknown'),
        }
        analysis = generate_ai_analysis(
            athlete_info=athlete_info,
            physical_profile=assessment.get('physical_profile', {}),
            recommendations=assessment.get('recommendations', [])
        )
        return jsonify({'analysis': analysis}), 200

    except Exception as err:
        return jsonify({'error': 'Failed to generate AI analysis', 'details': str(err)}), 500
