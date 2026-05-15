"""
utils/security.py - Security Utilities
=======================================
Password hashing helpers (future upgrade from plain-text passwords).
Also provides a login_required decorator for route protection.
"""
from functools import wraps
from flask import session, redirect, url_for

try:
    from werkzeug.security import generate_password_hash, check_password_hash
    _WERKZEUG_AVAILABLE = True
except ImportError:
    _WERKZEUG_AVAILABLE = False


def hash_password(plain: str) -> str:
    """
    Hash a plain-text password using werkzeug pbkdf2.
    Falls back to returning the plain-text if werkzeug is unavailable.
    """
    if _WERKZEUG_AVAILABLE:
        return generate_password_hash(plain)
    return plain  # Fallback (not recommended for production)


def verify_password(plain: str, hashed: str) -> bool:
    """
    Verify a plain-text password against its hash.
    Also accepts plain-text comparison for backward compatibility.
    """
    if _WERKZEUG_AVAILABLE:
        # Try hashed check first; fall back to plain-text equality
        try:
            return check_password_hash(hashed, plain)
        except Exception:
            return plain == hashed
    return plain == hashed


def login_required(f):
    """
    Decorator: redirect to login if no active session.
    Usage:
        @login_required
        def my_route(): ...
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user' not in session:
            return redirect(url_for('auth.login'))
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    """
    Decorator: redirect to login if the current user is not an admin.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        if session.get('role') != 'admin':
            return redirect(url_for('auth.login'))
        return f(*args, **kwargs)
    return decorated
