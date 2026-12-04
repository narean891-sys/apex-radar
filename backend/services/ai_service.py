"""
AI Athlete Analysis Service
Generates contextual physical summaries, strengths, development areas,
and sport pathways using LLM APIs (Gemini/OpenAI) or an expert-calibrated
deterministic sports-science fallback analyzer.
AI never modifies raw measurements or calculated scores.
"""

import json
import urllib.request
import urllib.error
from config.config import config

DISCLAIMER_TEXT = (
    "Disclaimer: These AI insights and sport pathway indicators are synthesized strictly "
    "from measurable biometric test results. They represent potential biomechanical fits and "
    "do not guarantee competitive achievement, nor do they replace personalized athletic coaching."
)

def generate_ai_analysis(athlete_info: dict, physical_profile: dict, recommendations: list) -> dict:
    """
    Produces narrative athlete analysis from the calculated physical performance scores.
    """
    scores = physical_profile.get('scores', {})
    strongest = [item['label'] for item in physical_profile.get('strongest_abilities', [])]
    development = [item['label'] for item in physical_profile.get('development_areas', [])]
    top_sports = [rec['name'] for rec in recommendations[:3]]

    # 1. Attempt Gemini API if configured
    if config.GEMINI_API_KEY and config.AI_PROVIDER == 'gemini':
        try:
            return _call_gemini_api(athlete_info, physical_profile, top_sports)
        except Exception as e:
            print(f"Gemini API invocation fallback: {e}")

    # 2. Attempt OpenAI API if configured
    if config.OPENAI_API_KEY and config.AI_PROVIDER == 'openai':
        try:
            return _call_openai_api(athlete_info, physical_profile, top_sports)
        except Exception as e:
            print(f"OpenAI API invocation fallback: {e}")

    # 3. Deterministic Sports-Science Fallback Engine (Always available & reliable)
    return _generate_deterministic_analysis(athlete_info, scores, strongest, development, top_sports)


def _generate_deterministic_analysis(athlete_info: dict, scores: dict, strongest: list, development: list, top_sports: list) -> dict:
    """
    High-fidelity sports science synthesis based on standardized biometric profiles.
    """
    name = athlete_info.get('name', 'Athlete')
    age = athlete_info.get('age', 18)
    overall_score = sum(scores.values()) // max(1, len(scores))

    # Narrative building
    if overall_score >= 80:
        tier_summary = "demonstrates an advanced athletic foundation with high neuromuscular responsiveness and power output."
    elif overall_score >= 65:
        tier_summary = "exhibits a well-rounded athletic profile with clear standout physical abilities and high developmental upside."
    else:
        tier_summary = "displays an emerging physical base with distinct natural aptitudes that can be targeted for accelerated development."

    summary = (
        f"{name} (Age {age}) {tier_summary} "
        f"Your strongest measurable parameters are {', '.join(strongest)}, highlighting natural kinetic efficiency. "
        f"Individual sports requiring rapid mechanical acceleration and dynamic movement show the strongest baseline affinity."
    )

    strengths_explanation = [
        f"{ability}: Scored among your highest measurable test percentiles, providing a competitive physical foundation."
        for ability in strongest
    ]

    development_explanation = [
        f"{ability}: Targeted mobility or conditioning here will help balance your overall athletic kinetic chain."
        for ability in development
    ]

    return {
        'athlete_summary': summary,
        'strengths': strongest,
        'strengths_detail': strengths_explanation,
        'development_areas': development,
        'development_areas_detail': development_explanation,
        'potential_sports': top_sports,
        'overall_rating_tier': 'High Performance' if overall_score >= 80 else ('Competitive Potential' if overall_score >= 65 else 'Developmental'),
        'provider': 'Apex Radar Sports Science Engine',
        'disclaimer': DISCLAIMER_TEXT
    }


def _call_gemini_api(athlete_info: dict, physical_profile: dict, top_sports: list) -> dict:
    prompt = (
        f"You are a sports physiologist analyzing an athlete's physical assessment. "
        f"Athlete: {athlete_info.get('name')}, Age: {athlete_info.get('age')}, Gender: {athlete_info.get('gender')}. "
        f"Physical performance scores (0-100 scale): {json.dumps(physical_profile.get('scores'))}. "
        f"Strongest abilities: {physical_profile.get('strongest_abilities')}. "
        f"Development areas: {physical_profile.get('development_areas')}. "
        f"Top matched sports: {top_sports}. "
        f"Respond in valid JSON with keys: athlete_summary (string), strengths (list of strings), development_areas (list of strings), potential_sports (list of strings)."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={config.GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json"}
    }
    
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST'
    )
    with urllib.request.urlopen(req, timeout=8) as response:
        result = json.loads(response.read().decode('utf-8'))
        raw_text = result['candidates'][0]['content']['parts'][0]['text']
        data = json.loads(raw_text)
        data['provider'] = 'Gemini 1.5 Flash'
        data['disclaimer'] = DISCLAIMER_TEXT
        return data


def _call_openai_api(athlete_info: dict, physical_profile: dict, top_sports: list) -> dict:
    prompt = (
        f"Analyze this athlete's physical scores: {json.dumps(physical_profile.get('scores'))}. "
        f"Return JSON with: athlete_summary, strengths, development_areas, potential_sports."
    )
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": "gpt-4o-mini",
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"}
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f"Bearer {config.OPENAI_API_KEY}"
        },
        method='POST'
    )
    with urllib.request.urlopen(req, timeout=8) as response:
        result = json.loads(response.read().decode('utf-8'))
        data = json.loads(result['choices'][0]['message']['content'])
        data['provider'] = 'OpenAI GPT-4o Mini'
        data['disclaimer'] = DISCLAIMER_TEXT
        return data
