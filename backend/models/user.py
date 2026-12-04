"""
User, Athlete, and Coach/Scout Data Models
Handles user creation, role assignment (Athlete vs Coach/Scout),
demographics, shortlisting, and scouting connections.
"""

import datetime
from models.db import db
from utils.auth_utils import hash_password

class UserModel:
    @staticmethod
    def create_user(
        email: str,
        password: str,
        name: str,
        role: str = 'athlete',
        # Athlete-specific fields:
        age: int = None,
        gender: str = None,
        height: float = None,
        sporting_background: str = "",
        # Coach/Scout-specific fields:
        sport: str = None,
        organization: str = None,
        coach_role: str = None
    ):
        clean_email = email.strip().lower()
        clean_role = role.strip().lower()

        # Check existing
        existing = db.users.find_one({'email': clean_email})
        if existing:
            raise ValueError("An account with this email already exists.")

        user_doc = {
            'email': clean_email,
            'password_hash': hash_password(password),
            'name': name.strip(),
            'role': clean_role,
            'created_at': datetime.datetime.utcnow().isoformat(),
            'updated_at': datetime.datetime.utcnow().isoformat(),
        }

        if clean_role == 'coach':
            user_doc.update({
                'sport': sport.strip() if sport else "Multi-Sport",
                'organization': organization.strip() if organization else "Independent Scout",
                'coach_role': coach_role.strip() if coach_role else "Scout",
                'shortlisted_athletes': [],
            })
        else:
            # Athlete role
            user_doc.update({
                'age': int(age) if age is not None else 18,
                'gender': gender.strip().lower() if gender else "prefer_not_to_say",
                'height': float(height) if height is not None else 175.0,
                'sporting_background': sporting_background.strip() if sporting_background else "None",
                'role': 'athlete'
            })

        res = db.users.insert_one(user_doc)
        user_doc['_id'] = res.inserted_id
        return UserModel.sanitize(user_doc)

    @staticmethod
    def get_by_id(user_id: str):
        user = db.users.find_one({'_id': str(user_id)})
        return UserModel.sanitize(user) if user else None

    @staticmethod
    def get_by_email(email: str):
        clean_email = email.strip().lower()
        return db.users.find_one({'email': clean_email})

    @staticmethod
    def sanitize(user_doc: dict):
        if not user_doc:
            return None
        safe = dict(user_doc)
        safe.pop('password_hash', None)
        return safe

    @staticmethod
    def add_to_shortlist(coach_id: str, athlete_id: str):
        coach = db.users.find_one({'_id': str(coach_id)})
        if not coach or coach.get('role') != 'coach':
            raise ValueError("Coach account not found")

        shortlist = coach.get('shortlisted_athletes', [])
        athlete_id_str = str(athlete_id)
        if athlete_id_str not in shortlist:
            shortlist.append(athlete_id_str)
            db.users.update_one(
                {'_id': str(coach_id)},
                {'$set': {'shortlisted_athletes': shortlist}}
            )
        return shortlist

    @staticmethod
    def remove_from_shortlist(coach_id: str, athlete_id: str):
        coach = db.users.find_one({'_id': str(coach_id)})
        if not coach or coach.get('role') != 'coach':
            raise ValueError("Coach account not found")

        shortlist = coach.get('shortlisted_athletes', [])
        athlete_id_str = str(athlete_id)
        if athlete_id_str in shortlist:
            shortlist = [aid for aid in shortlist if aid != athlete_id_str]
            db.users.update_one(
                {'_id': str(coach_id)},
                {'$set': {'shortlisted_athletes': shortlist}}
            )
        return shortlist

    @staticmethod
    def get_coach_shortlist(coach_id: str):
        coach = db.users.find_one({'_id': str(coach_id)})
        if not coach:
            return []
        return coach.get('shortlisted_athletes', [])


class ConnectionModel:
    """Manages scouting inquiries and communication between coaches and athletes."""
    @staticmethod
    def create_connection(
        coach_id: str,
        coach_name: str,
        organization: str,
        coach_role: str,
        athlete_id: str,
        athlete_name: str,
        inquiry_type: str,
        message: str,
        contact_email: str
    ):
        conn_doc = {
            'coach_id': str(coach_id),
            'coach_name': coach_name,
            'organization': organization,
            'coach_role': coach_role,
            'athlete_id': str(athlete_id),
            'athlete_name': athlete_name,
            'inquiry_type': inquiry_type,
            'message': message.strip(),
            'contact_email': contact_email.strip(),
            'status': 'sent',
            'created_at': datetime.datetime.utcnow().isoformat()
        }
        res = db.connections.insert_one(conn_doc)
        conn_doc['_id'] = res.inserted_id
        return conn_doc

    @staticmethod
    def list_by_coach(coach_id: str):
        return db.connections.find(
            {'coach_id': str(coach_id)},
            sort=[('created_at', -1)]
        )

    @staticmethod
    def list_by_athlete(athlete_id: str):
        return db.connections.find(
            {'athlete_id': str(athlete_id)},
            sort=[('created_at', -1)]
        )
