"""
Input Validation for Athlete Assessments, Athlete Registration, and Coach/Scout Registration.
Guarantees clean, physically plausible measurements and role-specific validation.
"""

def validate_registration_input(data: dict):
    errors = []
    
    # Common validations
    if not data.get('email') or '@' not in str(data.get('email', '')):
        errors.append("A valid email address is required.")
    if not data.get('password') or len(str(data.get('password', ''))) < 6:
        errors.append("Password must be at least 6 characters long.")
    if not data.get('name') or len(str(data.get('name', '')).strip()) < 2:
        errors.append("Full name must be at least 2 characters.")

    role = str(data.get('role', 'athlete')).strip().lower()
    if role not in ['athlete', 'coach']:
        errors.append("Role must be either 'athlete' or 'coach'.")
        return errors

    if role == 'athlete':
        try:
            age = int(data.get('age', 0))
            if age < 8 or age > 99:
                errors.append("Age must be between 8 and 99 years.")
        except (ValueError, TypeError):
            errors.append("Age must be a valid integer.")

        gender = str(data.get('gender', '')).lower()
        if gender not in ['male', 'female', 'other', 'prefer_not_to_say']:
            errors.append("Gender must be one of: male, female, other, prefer_not_to_say.")

        try:
            height = float(data.get('height', 0))
            if height < 90 or height > 260:
                errors.append("Height must be between 90 cm and 260 cm.")
        except (ValueError, TypeError):
            errors.append("Height must be a valid number in cm.")

    elif role == 'coach':
        sport = str(data.get('sport', '')).strip()
        if not sport or len(sport) < 2:
            errors.append("Primary sport/event focus must be at least 2 characters.")

        org = str(data.get('organization', '')).strip()
        if not org or len(org) < 2:
            errors.append("Organization, College, or Academy name must be at least 2 characters.")

        coach_role = str(data.get('coach_role', 'Coach')).strip()
        if not coach_role:
            errors.append("Coach/Scout role title is required (e.g. Coach or Scout).")

    return errors

def validate_assessment_input(test_results: dict):
    """
    Validates the 8 raw test results.
    Returns (is_valid, sanitized_data, errors)
    """
    errors = []
    sanitized = {}

    # 1. Speed: 30m Sprint (seconds)
    try:
        sprint = float(test_results.get('sprint_30m', 0))
        if sprint < 2.5 or sprint > 15.0:
            errors.append("30m Sprint time must be between 2.5 and 15.0 seconds.")
        sanitized['sprint_30m'] = round(sprint, 2)
    except (ValueError, TypeError):
        errors.append("30m Sprint time must be a valid number in seconds.")

    # 2. Explosive Power: Standing Broad Jump (cm)
    try:
        jump = float(test_results.get('broad_jump', 0))
        if jump < 30.0 or jump > 420.0:
            errors.append("Standing Broad Jump distance must be between 30 cm and 420 cm.")
        sanitized['broad_jump'] = round(jump, 1)
    except (ValueError, TypeError):
        errors.append("Standing Broad Jump distance must be a valid number in cm.")

    # 3. Agility: Shuttle Run (seconds)
    try:
        agility = float(test_results.get('shuttle_run', 0))
        if agility < 3.5 or agility > 25.0:
            errors.append("Shuttle Run / Agility time must be between 3.5 and 25.0 seconds.")
        sanitized['shuttle_run'] = round(agility, 2)
    except (ValueError, TypeError):
        errors.append("Shuttle Run / Agility time must be a valid number in seconds.")

    # 4. Reaction: Reaction Time (ms)
    try:
        reaction = float(test_results.get('reaction_time', 0))
        if reaction < 90.0 or reaction > 1200.0:
            errors.append("Reaction time must be between 90 ms and 1200 ms.")
        sanitized['reaction_time'] = round(reaction, 1)
    except (ValueError, TypeError):
        errors.append("Reaction time must be a valid number in milliseconds.")

    # 5. Flexibility: Sit-and-Reach (cm)
    try:
        flex = float(test_results.get('sit_and_reach', 0))
        if flex < -30.0 or flex > 60.0:
            errors.append("Sit-and-Reach distance must be between -30 cm and +60 cm.")
        sanitized['sit_and_reach'] = round(flex, 1)
    except (ValueError, TypeError):
        errors.append("Sit-and-Reach distance must be a valid number in cm.")

    # 6. Endurance: Timed endurance distance (meters completed in standard test)
    try:
        endurance = float(test_results.get('endurance_run', 0))
        if endurance < 200.0 or endurance > 6000.0:
            errors.append("Endurance Run distance must be between 200 and 6000 meters.")
        sanitized['endurance_run'] = round(endurance, 1)
    except (ValueError, TypeError):
        errors.append("Endurance Run distance must be a valid number in meters.")

    # 7. Balance: Single-leg balance (seconds)
    try:
        balance = float(test_results.get('balance_test', 0))
        if balance < 1.0 or balance > 240.0:
            errors.append("Single-leg balance time must be between 1.0 and 240.0 seconds.")
        sanitized['balance_test'] = round(balance, 1)
    except (ValueError, TypeError):
        errors.append("Single-leg balance time must be a valid number in seconds.")

    # 8. Coordination: Coordination assessment (repetitions)
    try:
        coord = float(test_results.get('coordination_drill', 0))
        if coord < 0.0 or coord > 150.0:
            errors.append("Coordination drill score must be between 0 and 150 repetitions.")
        sanitized['coordination_drill'] = round(coord, 1)
    except (ValueError, TypeError):
        errors.append("Coordination drill score must be a valid number of repetitions.")

    return len(errors) == 0, sanitized, errors
