"""
Authentication Utilities: Password Hashing, JWT Encoding/Decoding, and Auth Decorators.
Includes Role-Based Access Control (RBAC) with @role_required.
Zero external dependency: uses Python's standard hashlib, hmac, base64, time.
"""

import hmac
import hashlib
import base64
import json
import time
import os
from functools import wraps
from config.config import config
from models.db import db
from utils.flask_compat import request, g, jsonify

def hash_password(password: str) -> str:
    """Hashes a password using PBKDF2-HMAC-SHA256 with a unique random salt."""
    salt = os.urandom(16).hex()
    key = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt.encode('utf-8'),
        100000
    )
    return f"{salt}:{key.hex()}"

def verify_password(stored_hash: str, password: str) -> bool:
    """Verifies a plain password against the stored salt:hash string."""
    try:
        parts = stored_hash.split(':')
        if len(parts) != 2:
            return False
        salt, expected_hex = parts
        key = hashlib.pbkdf2_hmac(
            'sha256',
            password.encode('utf-8'),
            salt.encode('utf-8'),
            100000
        )
        return hmac.compare_digest(key.hex(), expected_hex)
    except Exception:
        return False

def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('utf-8')

def _b64url_decode(data_str: str) -> bytes:
    padding = '=' * (4 - (len(data_str) % 4))
    return base64.urlsafe_b64decode(data_str + padding)

def create_jwt_token(payload: dict) -> str:
    """Creates a signed JWT string using HMAC-SHA256."""
    header = {"alg": "HS256", "typ": "JWT"}
    payload_copy = dict(payload)
    if 'exp' not in payload_copy:
        payload_copy['exp'] = int(time.time()) + (config.JWT_EXPIRATION_HOURS * 3600)
    
    encoded_header = _b64url_encode(json.dumps(header).encode('utf-8'))
    encoded_payload = _b64url_encode(json.dumps(payload_copy).encode('utf-8'))
    message = f"{encoded_header}.{encoded_payload}".encode('utf-8')
    
    signature = hmac.new(
        config.JWT_SECRET.encode('utf-8'),
        message,
        hashlib.sha256
    ).digest()
    encoded_signature = _b64url_encode(signature)
    return f"{encoded_header}.{encoded_payload}.{encoded_signature}"

def decode_jwt_token(token: str) -> dict:
    """Validates and decodes a JWT token."""
    parts = token.split('.')
    if len(parts) != 3:
        raise ValueError("Invalid token format")
    
    encoded_header, encoded_payload, encoded_signature = parts
    message = f"{encoded_header}.{encoded_payload}".encode('utf-8')
    
    expected_sig = hmac.new(
        config.JWT_SECRET.encode('utf-8'),
        message,
        hashlib.sha256
    ).digest()
    
    received_sig = _b64url_decode(encoded_signature)
    if not hmac.compare_digest(expected_sig, received_sig):
        raise ValueError("Invalid token signature")
        
    payload = json.loads(_b64url_decode(encoded_payload).decode('utf-8'))
    if 'exp' in payload and time.time() > payload['exp']:
        raise ValueError("Token has expired")
        
    return payload

def login_required(f):
    """Route decorator enforcing JWT Bearer authentication."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({"error": "Authorization token required", "code": "UNAUTHORIZED"}), 401
        
        token = auth_header.split(' ', 1)[1].strip()
        try:
            payload = decode_jwt_token(token)
            user = db.users.find_one({'_id': payload.get('user_id')})
            if not user:
                return jsonify({"error": "User account not found", "code": "USER_NOT_FOUND"}), 401
            g.current_user = user
        except ValueError as err:
            return jsonify({"error": str(err), "code": "INVALID_TOKEN"}), 401
        except Exception as err:
            return jsonify({"error": "Authentication failure", "details": str(err)}), 401
            
        return f(*args, **kwargs)
    return decorated_function

def role_required(*allowed_roles):
    """
    Route decorator enforcing Role-Based Access Control (RBAC).
    Guarantees user is authenticated and possesses one of the allowed roles.
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # Ensure user is loaded
            if not hasattr(g, 'current_user') or not g.current_user:
                auth_header = request.headers.get('Authorization', '')
                if not auth_header or not auth_header.startswith('Bearer '):
                    return jsonify({"error": "Authorization token required", "code": "UNAUTHORIZED"}), 401
                token = auth_header.split(' ', 1)[1].strip()
                try:
                    payload = decode_jwt_token(token)
                    user = db.users.find_one({'_id': payload.get('user_id')})
                    if not user:
                        return jsonify({"error": "User account not found", "code": "USER_NOT_FOUND"}), 401
                    g.current_user = user
                except Exception as err:
                    return jsonify({"error": "Authentication failure", "code": "UNAUTHORIZED", "details": str(err)}), 401

            user_role = g.current_user.get('role', 'athlete')
            if user_role not in allowed_roles:
                return jsonify({
                    "error": f"Access forbidden. This action requires role: {', '.join(allowed_roles)}",
                    "code": "FORBIDDEN",
                    "current_role": user_role
                }), 403
                
            return f(*args, **kwargs)
        return decorated_function
    return decorator
