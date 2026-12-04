"""
Authentication Routes: Register, Login, and Profile fetching with dual-role support.
"""

from utils.flask_compat import Blueprint, request, jsonify, g
from models.user import UserModel
from utils.auth_utils import verify_password, create_jwt_token, login_required
from utils.validation import validate_registration_input

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}
    
    # Validation
    errors = validate_registration_input(data)
    if errors:
        return jsonify({'error': 'Validation failed', 'details': errors}), 400

    role = data.get('role', 'athlete').strip().lower()

    try:
        user = UserModel.create_user(
            email=data['email'],
            password=data['password'],
            name=data['name'],
            role=role,
            # Athlete fields
            age=data.get('age'),
            gender=data.get('gender'),
            height=data.get('height'),
            sporting_background=data.get('sporting_background', ''),
            # Coach fields
            sport=data.get('sport'),
            organization=data.get('organization'),
            coach_role=data.get('coach_role')
        )

        token = create_jwt_token({
            'user_id': str(user['_id']),
            'email': user['email'],
            'name': user['name'],
            'role': user.get('role', 'athlete')
        })

        return jsonify({
            'message': f"{'Coach/Scout' if role == 'coach' else 'Athlete'} account successfully registered",
            'token': token,
            'user': user
        }), 201

    except ValueError as val_err:
        return jsonify({'error': str(val_err)}), 409
    except Exception as err:
        return jsonify({'error': 'Failed to create account', 'details': str(err)}), 500


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    user = UserModel.get_by_email(email)
    if not user or not verify_password(user.get('password_hash', ''), password):
        return jsonify({'error': 'Invalid email or password.'}), 401

    token = create_jwt_token({
        'user_id': str(user['_id']),
        'email': user['email'],
        'name': user['name'],
        'role': user.get('role', 'athlete')
    })

    return jsonify({
        'message': 'Login successful',
        'token': token,
        'user': UserModel.sanitize(user)
    }), 200


@auth_bp.route('/me', methods=['GET'])
@login_required
def get_current_user():
    return jsonify({
        'user': UserModel.sanitize(g.current_user)
    }), 200
