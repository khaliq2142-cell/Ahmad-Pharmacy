"""
config.py - Application Configuration
======================================
All sensitive settings loaded from environment variables.
Fallback values are kept for development convenience.
"""
import os
from dotenv import load_dotenv

# Load .env file if it exists
load_dotenv()

class Config:
    """Base configuration class."""

    # --- Flask ---
    SECRET_KEY = os.environ.get('SECRET_KEY', 'ahmad_pharmacy_final_v5_ultra_secure')

    # --- File Upload ---
    UPLOAD_FOLDER = os.environ.get('UPLOAD_FOLDER', 'static/uploads')
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16 MB max upload size

    # --- MySQL Database ---
    DB_HOST     = os.environ.get('DB_HOST',     'localhost')
    DB_USER     = os.environ.get('DB_USER',     'root')
    DB_PASSWORD = os.environ.get('DB_PASSWORD', '')          # Set via .env in production
    DB_NAME     = os.environ.get('DB_NAME',     'ahmad_db')
    DB_PORT     = int(os.environ.get('DB_PORT', 3306))


class DevelopmentConfig(Config):
    """Development-specific config."""
    DEBUG = True


class ProductionConfig(Config):
    """Production-specific config."""
    DEBUG = False


# Active configuration (switch to ProductionConfig before deploying)
ActiveConfig = DevelopmentConfig
