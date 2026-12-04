"""
Coach and Scout Routes:
Athlete discovery, multi-metric filtering, talent sorting, profile evaluation,
shortlisting, and connection inquiries.
Strictly protected by Coach/Scout role authorization.
"""

from utils.flask_compat import Blueprint, request, jsonify, g
from models.db import db
from models.user import UserModel, ConnectionModel
from models.assessment import AssessmentModel
from utils.auth_utils import login_required, role_required

coach_bp = Blueprint('coach', __name__, url_prefix='/api/coach')

@coach_bp.route('/athletes', methods=['GET'])
@login_required
@role_required('coach')
def discover_athletes():
    """
    Search and filter verified athletes based on raw and normalized physical abilities,
    recommended sports, and biometric thresholds.
    """
    search_query = request.args.get('search', '').strip().lower()
    sport_filter = request.args.get('sport', '').strip().lower()
    sort_by = request.args.get('sort_by', 'overall').strip().lower()
    order = request.args.get('order', 'desc').strip().lower()

    # Minimum score thresholds
    min_overall = float(request.args.get('min_overall', 0))
    min_speed = float(request.args.get('min_speed', 0))
    min_power = float(request.args.get('min_power', 0))
    min_agility = float(request.args.get('min_agility', 0))
    min_reaction = float(request.args.get('min_reaction', 0))
    min_flexibility = float(request.args.get('min_flexibility', 0))
    min_endurance = float(request.args.get('min_endurance', 0))
    min_balance = float(request.args.get('min_balance', 0))
    min_coordination = float(request.args.get('min_coordination', 0))

    coach_id = str(g.current_user['_id'])
    shortlist_ids = UserModel.get_coach_shortlist(coach_id)

    # 1. Fetch all athletes
    all_users = db.users.find({'role': 'athlete'})
    filtered_athletes = []

    for user in all_users:
        user_id = str(user['_id'])
        name = user.get('name', '')
        sporting_bg = user.get('sporting_background', '')

        # Text search filter
        if search_query:
            match_name = search_query in name.lower()
            match_bg = search_query in sporting_bg.lower()
            if not match_name and not match_bg:
                continue

        # Get athlete latest assessment
        latest_assessment = AssessmentModel.get_latest_by_user(user_id)
        if not latest_assessment:
            # Athlete has not completed assessments yet
            scores = {}
            overall_score = 0
            recs = []
            has_assessment = False
        else:
            has_assessment = True
            scores = latest_assessment.get('physical_profile', {}).get('scores', {})
            overall_score = latest_assessment.get('physical_profile', {}).get('overall_score', 0)
            recs = latest_assessment.get('recommendations', [])

        # Filter by minimum score thresholds
        if overall_score < min_overall:
            continue
        if scores.get('speed', 0) < min_speed:
            continue
        if scores.get('explosive_power', 0) < min_power:
            continue
        if scores.get('agility', 0) < min_agility:
            continue
        if scores.get('reaction_time', 0) < min_reaction:
            continue
        if scores.get('flexibility', 0) < min_flexibility:
            continue
        if scores.get('endurance', 0) < min_endurance:
            continue
        if scores.get('balance', 0) < min_balance:
            continue
        if scores.get('coordination', 0) < min_coordination:
            continue

        # Filter by sport affinity if requested
        if sport_filter and sport_filter != 'all':
            matched_sports = [r.get('sport_id', '').lower() for r in recs]
            matched_names = [r.get('name', '').lower() for r in recs]
            if not any(sport_filter in s for s in matched_sports + matched_names):
                continue

        athlete_card = {
            'athlete_id': user_id,
            'name': name,
            'age': user.get('age'),
            'gender': user.get('gender'),
            'height': user.get('height'),
            'sporting_background': sporting_bg,
            'has_assessment': has_assessment,
            'overall_score': overall_score,
            'scores': scores,
            'strongest_abilities': latest_assessment.get('physical_profile', {}).get('strongest_abilities', []) if latest_assessment else [],
            'top_recommendations': recs[:3] if recs else [],
            'latest_assessment_id': latest_assessment.get('_id') if latest_assessment else None,
            'created_at': user.get('created_at'),
            'is_shortlisted': user_id in shortlist_ids
        }
        filtered_athletes.append(athlete_card)

    # Sorting
    reverse_sort = (order == 'desc')
    if sort_by == 'overall':
        filtered_athletes.sort(key=lambda a: a['overall_score'], reverse=reverse_sort)
    elif sort_by in ['speed', 'explosive_power', 'agility', 'reaction_time', 'flexibility', 'endurance', 'balance', 'coordination']:
        filtered_athletes.sort(key=lambda a: a['scores'].get(sort_by, 0), reverse=reverse_sort)
    elif sort_by == 'name':
        filtered_athletes.sort(key=lambda a: a['name'].lower(), reverse=reverse_sort)
    elif sort_by == 'date':
        filtered_athletes.sort(key=lambda a: a['created_at'] or '', reverse=reverse_sort)

    return jsonify({
        'athletes': filtered_athletes,
        'total_count': len(filtered_athletes),
        'filters_applied': {
            'search': search_query,
            'sport': sport_filter,
            'sort_by': sort_by,
            'order': order
        }
    }), 200


@coach_bp.route('/athletes/<athlete_id>', methods=['GET'])
@login_required
@role_required('coach')
def get_scouted_athlete_detail(athlete_id):
    """
    Returns full scout profile for a specific athlete.
    """
    athlete = UserModel.get_by_id(athlete_id)
    if not athlete or athlete.get('role') != 'athlete':
        return jsonify({'error': 'Athlete not found'}), 404

    coach_id = str(g.current_user['_id'])
    shortlist_ids = UserModel.get_coach_shortlist(coach_id)

    assessments = AssessmentModel.list_by_user(athlete_id)
    latest_assessment = assessments[0] if assessments else None

    return jsonify({
        'athlete': athlete,
        'latest_assessment': latest_assessment,
        'assessment_history': assessments,
        'is_shortlisted': str(athlete_id) in shortlist_ids
    }), 200


@coach_bp.route('/shortlist/<athlete_id>', methods=['POST'])
@login_required
@role_required('coach')
def toggle_shortlist_athlete(athlete_id):
    """
    Toggles an athlete's shortlisted state on the coach account.
    """
    coach_id = str(g.current_user['_id'])
    shortlist_ids = UserModel.get_coach_shortlist(coach_id)
    athlete_id_str = str(athlete_id)

    if athlete_id_str in shortlist_ids:
        updated_list = UserModel.remove_from_shortlist(coach_id, athlete_id_str)
        is_shortlisted = False
        msg = "Athlete removed from shortlist."
    else:
        # Check athlete exists
        target = UserModel.get_by_id(athlete_id_str)
        if not target:
            return jsonify({'error': 'Athlete does not exist'}), 404
        updated_list = UserModel.add_to_shortlist(coach_id, athlete_id_str)
        is_shortlisted = True
        msg = "Athlete added to shortlist."

    return jsonify({
        'message': msg,
        'is_shortlisted': is_shortlisted,
        'shortlisted_athletes': updated_list
    }), 200


@coach_bp.route('/shortlist', methods=['GET'])
@login_required
@role_required('coach')
def get_shortlisted_athletes():
    """
    Returns all athletes currently on the coach's scouting shortlist.
    """
    coach_id = str(g.current_user['_id'])
    shortlist_ids = UserModel.get_coach_shortlist(coach_id)
    shortlisted_athletes = []

    for aid in shortlist_ids:
        athlete = UserModel.get_by_id(aid)
        if athlete:
            latest = AssessmentModel.get_latest_by_user(aid)
            shortlisted_athletes.append({
                'athlete_id': str(athlete['_id']),
                'name': athlete.get('name'),
                'age': athlete.get('age'),
                'gender': athlete.get('gender'),
                'height': athlete.get('height'),
                'sporting_background': athlete.get('sporting_background'),
                'overall_score': latest.get('physical_profile', {}).get('overall_score', 0) if latest else 0,
                'scores': latest.get('physical_profile', {}).get('scores', {}) if latest else {},
                'top_recommendations': latest.get('recommendations', [])[:3] if latest else [],
                'latest_assessment': latest,
                'is_shortlisted': True
            })

    return jsonify({
        'shortlist': shortlisted_athletes,
        'count': len(shortlisted_athletes)
    }), 200


@coach_bp.route('/connect/<athlete_id>', methods=['POST'])
@login_required
@role_required('coach')
def connect_athlete(athlete_id):
    """
    Sends a scouting recruitment or connection inquiry to an athlete.
    """
    data = request.get_json(silent=True) or {}
    message = data.get('message', '').strip()
    inquiry_type = data.get('inquiry_type', 'Recruitment').strip()
    contact_email = data.get('contact_email', g.current_user.get('email', '')).strip()

    if not message or len(message) < 5:
        return jsonify({'error': 'A message of at least 5 characters is required.'}), 400

    athlete = UserModel.get_by_id(athlete_id)
    if not athlete or athlete.get('role') != 'athlete':
        return jsonify({'error': 'Athlete not found'}), 404

    connection = ConnectionModel.create_connection(
        coach_id=str(g.current_user['_id']),
        coach_name=g.current_user.get('name', 'Coach'),
        organization=g.current_user.get('organization', 'Athletics Org'),
        coach_role=g.current_user.get('coach_role', 'Coach'),
        athlete_id=str(athlete_id),
        athlete_name=athlete.get('name', 'Athlete'),
        inquiry_type=inquiry_type,
        message=message,
        contact_email=contact_email
    )

    return jsonify({
        'message': f"Inquiry sent to {athlete.get('name')} successfully.",
        'connection': connection
    }), 201


@coach_bp.route('/connections', methods=['GET'])
@login_required
@role_required('coach')
def get_coach_connections():
    """
    Lists all scouting inquiries sent by this coach.
    """
    coach_id = str(g.current_user['_id'])
    conns = ConnectionModel.list_by_coach(coach_id)
    return jsonify({
        'connections': conns,
        'count': len(conns)
    }), 200
