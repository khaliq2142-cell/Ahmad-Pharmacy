"""
services/auth_service.py - Authentication Business Logic
=========================================================
All login / logout / user management logic lives here.
Routes call these functions; they never touch the DB directly.
"""
from database.db import get_db_connection
from utils.security import hash_password, verify_password

def authenticate_user(username: str, password: str) -> dict | None:
    """
    Verify username + password against the users table.

    Returns the user row dict on success, None on failure.
    """
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM users WHERE username = %s", (username,))
        user = cursor.fetchone()
        if user and verify_password(password, user['password']):
            return user
        return None
    finally:
        conn.close()


def get_all_users() -> list:
    """Return all users (excluding passwords) for the management page."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT id, username, role FROM users ORDER BY id ASC")
        return cursor.fetchall()
    finally:
        conn.close()


def create_user(username: str, password: str, role: str) -> None:
    """Insert a new user. Raises on duplicate username."""
    hashed_pw = hash_password(password)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (username, password, role) VALUES (%s, %s, %s)",
            (username, hashed_pw, role)
        )
        conn.commit()
    finally:
        conn.close()


def delete_user(user_id: int) -> None:
    """Permanently remove a user by primary key."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
        conn.commit()
    finally:
        conn.close()
