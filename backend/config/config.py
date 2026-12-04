"""
Apex Radar Configuration Module
Centralized configuration loading from environment variables.
"""

import os

# Try loading python-dotenv if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


class Config:
    # Server configuration
    PORT = int(os.environ.get("PORT", 5000))
    HOST = os.environ.get("HOST", "0.0.0.0")
    ENV = os.environ.get("FLASK_ENV", "development")
    DEBUG = os.environ.get("FLASK_DEBUG", "1") == "1"

    # Security Keys
    SECRET_KEY = os.environ.get("SECRET_KEY", "apex-radar-secret-key-prod-2026")
    JWT_SECRET = os.environ.get("JWT_SECRET", "apex-radar-jwt-secret-key-prod-2026")
    JWT_EXPIRATION_HOURS = int(os.environ.get("JWT_EXPIRATION_HOURS", 72))

    # MongoDB Atlas Database Configuration
    MONGODB_URI = os.environ.get("MONGODB_URI", "")
    DB_NAME = os.environ.get("DB_NAME", "apex_radar")

    # AI Configuration (Gemini / OpenAI API)
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
    OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "")
    AI_PROVIDER = os.environ.get("AI_PROVIDER", "gemini")

    # CORS Allowed Origins
    CORS_ORIGINS = os.environ.get(
        "CORS_ORIGINS", 
        "http://localhost:5173,http://localhost:3000,https://apex-radar.vercel.app"
    ).split(",")


config = Config()
