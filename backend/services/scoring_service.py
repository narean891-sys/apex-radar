"""
Transparent Physical-Performance Scoring Service.
Converts raw measurable physical test values into normalized 0-100 performance scores.
All scoring logic is strictly deterministic and mathematical.
AI is NEVER used to invent numerical test scores.
"""

def _clamp(value: float, min_val: float = 5.0, max_val: float = 100.0) -> int:
    return int(round(max(min_val, min(max_val, value))))

def calculate_speed_score(sprint_30m: float) -> int:
    """30m Sprint: Faster time (lower seconds) yields higher score."""
    # Elite: ~3.7s (100 pts), Solid: ~4.3s (80 pts), Average: ~4.9s (60 pts), Untrained: ~6.2s (25 pts)
    score = 100.0 - ((sprint_30m - 3.7) / (6.2 - 3.7)) * 75.0
    return _clamp(score)

def calculate_power_score(broad_jump_cm: float) -> int:
    """Standing Broad Jump: Greater distance yields higher score."""
    # Elite: ~290cm (100 pts), Solid: ~240cm (80 pts), Average: ~195cm (60 pts), Untrained: ~135cm (25 pts)
    score = 25.0 + ((broad_jump_cm - 135.0) / (290.0 - 135.0)) * 75.0
    return _clamp(score)

def calculate_agility_score(shuttle_run_sec: float) -> int:
    """Shuttle Run: Faster time yields higher score."""
    # Elite: ~4.2s (100 pts), Solid: ~5.0s (80 pts), Average: ~5.8s (60 pts), Untrained: ~7.5s (25 pts)
    score = 100.0 - ((shuttle_run_sec - 4.2) / (7.5 - 4.2)) * 75.0
    return _clamp(score)

def calculate_reaction_score(reaction_ms: float) -> int:
    """Reaction Time: Lower ms yields higher score."""
    # Elite: ~160ms (100 pts), Solid: ~220ms (82 pts), Average: ~290ms (60 pts), Untrained: ~420ms (25 pts)
    score = 100.0 - ((reaction_ms - 160.0) / (420.0 - 160.0)) * 75.0
    return _clamp(score)

def calculate_flexibility_score(sit_and_reach_cm: float) -> int:
    """Sit-and-Reach: Higher cm reach yields higher score."""
    # Elite: ~32cm (100 pts), Solid: ~20cm (80 pts), Average: ~8cm (60 pts), Untrained: ~ -8cm (25 pts)
    score = 25.0 + ((sit_and_reach_cm - (-8.0)) / (32.0 - (-8.0))) * 75.0
    return _clamp(score)

def calculate_endurance_score(endurance_meters: float) -> int:
    """Standardized Run distance: Higher distance yields higher score."""
    # Elite: ~3400m (100 pts), Solid: ~2700m (80 pts), Average: ~2100m (60 pts), Untrained: ~1300m (25 pts)
    score = 25.0 + ((endurance_meters - 1300.0) / (3400.0 - 1300.0)) * 75.0
    return _clamp(score)

def calculate_balance_score(balance_seconds: float) -> int:
    """Single-leg balance: Longer duration yields higher score."""
    # Elite: ~60s (100 pts), Solid: ~42s (80 pts), Average: ~25s (60 pts), Untrained: ~8s (25 pts)
    score = 25.0 + ((balance_seconds - 8.0) / (60.0 - 8.0)) * 75.0
    return _clamp(score)

def calculate_coordination_score(coordination_reps: float) -> int:
    """Standardized coordination drill reps: Higher count yields higher score."""
    # Elite: ~45 reps (100 pts), Solid: ~34 reps (80 pts), Average: ~22 reps (60 pts), Untrained: ~8 reps (25 pts)
    score = 25.0 + ((coordination_reps - 8.0) / (45.0 - 8.0)) * 75.0
    return _clamp(score)


def compute_physical_profile(raw_measurements: dict) -> dict:
    """
    Computes all 8 physical-performance scores and summarizes top strengths and development areas.
    """
    scores = {
        'speed': calculate_speed_score(raw_measurements['sprint_30m']),
        'explosive_power': calculate_power_score(raw_measurements['broad_jump']),
        'agility': calculate_agility_score(raw_measurements['shuttle_run']),
        'reaction_time': calculate_reaction_score(raw_measurements['reaction_time']),
        'flexibility': calculate_flexibility_score(raw_measurements['sit_and_reach']),
        'endurance': calculate_endurance_score(raw_measurements['endurance_run']),
        'balance': calculate_balance_score(raw_measurements['balance_test']),
        'coordination': calculate_coordination_score(raw_measurements['coordination_drill']),
    }

    # Human-readable labels
    metric_labels = {
        'speed': 'Speed',
        'explosive_power': 'Explosive Power',
        'agility': 'Agility',
        'reaction_time': 'Reaction Time',
        'flexibility': 'Flexibility',
        'endurance': 'Endurance',
        'balance': 'Balance',
        'coordination': 'Coordination',
    }

    # Rank sorted scores
    sorted_metrics = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    
    strongest_abilities = [
        {'key': k, 'label': metric_labels[k], 'score': v}
        for k, v in sorted_metrics[:3]
    ]

    development_areas = [
        {'key': k, 'label': metric_labels[k], 'score': v}
        for k, v in sorted_metrics[-3:]
    ]

    overall_score = int(round(sum(scores.values()) / len(scores)))

    return {
        'scores': scores,
        'overall_score': overall_score,
        'strongest_abilities': strongest_abilities,
        'development_areas': development_areas,
        'disclaimer': 'Platform-generated physical performance scores based on standardized benchmark normalization. Not a clinical, medical, or definitive physiological diagnosis.',
    }
