"""
Sports & Event Recommendation Engine.
Analyzes the athlete's 8 physical-performance scores and computes affinity
ratings across recognized individual athletic sports/events.
Recommendations are strictly grounded in measurable biomechanical scores.
"""

SPORTS_PROFILES = [
    {
        'id': 'sprinting',
        'name': 'Track Sprinting (100m, 200m)',
        'category': 'Track & Field',
        'description': 'High-velocity linear acceleration and maximal anaerobic output.',
        'weights': {
            'speed': 0.45,
            'explosive_power': 0.35,
            'reaction_time': 0.15,
            'agility': 0.05,
        },
        'primary_attributes': ['speed', 'explosive_power', 'reaction_time'],
        'rationale_template': 'Your explosive power ({explosive_power}) and raw speed ({speed}) provide a solid physical baseline for sprint starts and acceleration.'
    },
    {
        'id': 'long_jump',
        'name': 'Long Jump / Horizontal Jumps',
        'category': 'Track & Field',
        'description': 'Explosive take-off velocity combined with controlled aerial propulsion.',
        'weights': {
            'explosive_power': 0.45,
            'speed': 0.35,
            'coordination': 0.10,
            'flexibility': 0.10,
        },
        'primary_attributes': ['explosive_power', 'speed', 'flexibility'],
        'rationale_template': 'Outstanding horizontal takeoff power ({explosive_power}) coupled with approach speed ({speed}) are crucial determinants for jumping events.'
    },
    {
        'id': 'distance_running',
        'name': 'Middle / Long Distance Running',
        'category': 'Athletics',
        'description': 'Aerobic capacity, sustained pacing efficiency, and muscular stamina.',
        'weights': {
            'endurance': 0.60,
            'balance': 0.15,
            'speed': 0.15,
            'flexibility': 0.10,
        },
        'primary_attributes': ['endurance', 'balance'],
        'rationale_template': 'Strong sustained cardiovascular capacity ({endurance}) supports high-cadence pacing over 800m to 5000m distances.'
    },
    {
        'id': 'badminton',
        'name': 'Badminton (Singles)',
        'category': 'Racquet Sports',
        'description': 'Rapid directional changes, micro-second reactions, and lunging agility.',
        'weights': {
            'agility': 0.30,
            'reaction_time': 0.25,
            'coordination': 0.20,
            'speed': 0.15,
            'flexibility': 0.10,
        },
        'primary_attributes': ['agility', 'reaction_time', 'coordination'],
        'rationale_template': 'Exceptional agility ({agility}) and fast reaction ({reaction_time}) are prime physical indicators for court coverage and shuttle defense.'
    },
    {
        'id': 'tennis',
        'name': 'Tennis (Singles)',
        'category': 'Racquet Sports',
        'description': 'Multi-planar court transitions, kinetic chain power, and aerobic persistence.',
        'weights': {
            'agility': 0.25,
            'explosive_power': 0.20,
            'endurance': 0.20,
            'reaction_time': 0.20,
            'balance': 0.15,
        },
        'primary_attributes': ['agility', 'endurance', 'reaction_time'],
        'rationale_template': 'Balanced agility ({agility}), reaction time ({reaction_time}), and endurance ({endurance}) match the intense stop-and-go demands of baseline play.'
    },
    {
        'id': 'table_tennis',
        'name': 'Table Tennis',
        'category': 'Racquet Sports',
        'description': 'High-frequency neuromuscular responsiveness and hand-eye dexterity.',
        'weights': {
            'reaction_time': 0.40,
            'coordination': 0.30,
            'agility': 0.20,
            'balance': 0.10,
        },
        'primary_attributes': ['reaction_time', 'coordination', 'agility'],
        'rationale_template': 'Elite-level reaction response ({reaction_time}) and coordination ({coordination}) are ideal for lightning-fast rally exchanges.'
    },
    {
        'id': 'swimming',
        'name': 'Swimming (Sprint / Freestyle)',
        'category': 'Aquatics',
        'description': 'Upper and lower body coordination, shoulder mobility, and sustained power.',
        'weights': {
            'endurance': 0.35,
            'explosive_power': 0.25,
            'flexibility': 0.20,
            'coordination': 0.20,
        },
        'primary_attributes': ['endurance', 'explosive_power', 'flexibility'],
        'rationale_template': 'The blend of endurance ({endurance}), power ({explosive_power}), and joint flexibility ({flexibility}) aligns with hydrodynamic propulsion.'
    },
    {
        'id': 'gymnastics',
        'name': 'Artistic Gymnastics',
        'category': 'Acrobatic Sports',
        'description': 'Extreme range of motion, vestibular equilibrium, and relative explosive strength.',
        'weights': {
            'flexibility': 0.35,
            'balance': 0.25,
            'explosive_power': 0.20,
            'coordination': 0.20,
        },
        'primary_attributes': ['flexibility', 'balance', 'explosive_power'],
        'rationale_template': 'High mobility ({flexibility}) and vestibular balance ({balance}) indicate strong biomechanical capacity for apparatus work and floor tumbling.'
    },
    {
        'id': 'cycling',
        'name': 'Track / Road Cycling',
        'category': 'Cycling',
        'description': 'Lover-body power wattage, anaerobic threshold, and cardiovascular endurance.',
        'weights': {
            'endurance': 0.45,
            'explosive_power': 0.30,
            'balance': 0.15,
            'speed': 0.10,
        },
        'primary_attributes': ['endurance', 'explosive_power'],
        'rationale_template': 'Muscular endurance ({endurance}) combined with explosive lower-chain drive ({explosive_power}) matches high-wattage velodrome or road sprints.'
    }
]


def generate_sports_recommendations(scores: dict) -> list:
    """
    Computes weighted affinity scores for each individual sport based on the physical profile.
    Returns ranked list of sports recommendations.
    """
    recommendations = []

    for sport in SPORTS_PROFILES:
        total_weight = sum(sport['weights'].values())
        weighted_sum = sum(scores.get(attr, 50) * weight for attr, weight in sport['weights'].items())
        match_score = int(round(weighted_sum / total_weight))

        # Format custom rationale
        rationale = sport['rationale_template'].format(**scores)

        # Matched key attributes
        primary_skills = [
            {'attribute': attr.replace('_', ' ').title(), 'score': scores.get(attr, 0)}
            for attr in sport['primary_attributes']
        ]

        if match_score >= 82:
            tier = 'Strong Alignment'
        elif match_score >= 68:
            tier = 'Moderate Potential'
        else:
            tier = 'Developing Baseline'

        recommendations.append({
            'sport_id': sport['id'],
            'name': sport['name'],
            'category': sport['category'],
            'description': sport['description'],
            'match_score': match_score,
            'tier': tier,
            'primary_skills': primary_skills,
            'rationale': rationale,
        })

    # Sort descending by match score
    recommendations.sort(key=lambda s: s['match_score'], reverse=True)
    return recommendations
