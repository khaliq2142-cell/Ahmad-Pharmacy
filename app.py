"""
app.py - Application Entry Point
=================================
This file is intentionally minimal.
Responsibilities:
  1. Create the Flask application.
  2. Load configuration.
  3. Register all Blueprints.
  4. Start the development server (only when run directly).

All routes, business logic, and database queries live
inside their respective modules (routes/, services/, database/).
"""
import os
from flask import Flask
from flask_wtf.csrf import CSRFProtect

from config import ActiveConfig
from database.models import init_db

# Blueprint imports
from routes.auth_routes      import auth_bp
from routes.dashboard_routes import dashboard_bp
from routes.medicine_routes  import medicine_bp
from routes.sales_routes     import sales_bp
from routes.other_routes     import other_bp
from routes.print_routes     import print_bp

# New POS / GRN API blueprint (SQLite-backed, no MySQL needed)
from pos_api.routes import pos_api
from pos_api.db import init_db as init_pos_db


# ==========================================================================
# Application Factory
# ==========================================================================

csrf = CSRFProtect()

def create_app(config=ActiveConfig) -> Flask:
    """
    Create and configure the Flask application.
    Using an application factory makes the app testable and avoids
    circular imports.
    """
    app = Flask(__name__)

    # ------------------------------------------------------------------
    # Load configuration
    # ------------------------------------------------------------------
    app.secret_key = config.SECRET_KEY
    app.config['UPLOAD_FOLDER'] = config.UPLOAD_FOLDER
    app.config['MAX_CONTENT_LENGTH'] = config.MAX_CONTENT_LENGTH
    
    # Enable CSRF Protection
    csrf.init_app(app)
    from routes.print_routes import print_bp as _pb
    csrf.exempt(_pb)
    csrf.exempt(pos_api)  # API endpoints called from React

    # Ensure upload directory exists
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    # ------------------------------------------------------------------
    # Register Blueprints
    # ------------------------------------------------------------------
    app.register_blueprint(auth_bp)       # /login, /logout, /user_management …
    app.register_blueprint(dashboard_bp)  # /   (home)
    app.register_blueprint(medicine_bp)   # /inventory, /new_stock_add, /add_stock …
    app.register_blueprint(sales_bp)      # /billing, /complete_sale, /reports …
    app.register_blueprint(other_bp)      # /expenses, /suppliers, /purchase …
    app.register_blueprint(print_bp)      # /api/print-receipt
    app.register_blueprint(pos_api)       # /api/pos/*  (POS + GRN APIs)

    # Allow React frontend to call API
    @app.after_request
    def add_cors_headers(response):
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['Access-Control-Allow-Methods'] = 'GET,POST,PUT,DELETE,OPTIONS'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Requested-With'
        return response

    return app


# ==========================================================================
# Run
# ==========================================================================

app = create_app()   # Module-level instance (required by Gunicorn / Flask CLI)

if __name__ == '__main__':
    # Initialise SQLite POS database (always works)
    try:
        init_pos_db()
    except Exception as e:
        print(f"[WARNING] POS DB init failed: {e}")

    # Initialise legacy MySQL tables (skip silently if MySQL not available)
    try:
        init_db()
    except Exception as e:
        print(f"[WARNING] MySQL DB init skipped: {e}")

    app.run(debug=ActiveConfig.DEBUG, host='0.0.0.0', port=5000)