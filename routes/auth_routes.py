"""
routes/auth_routes.py - Authentication & User Management Blueprint
===================================================================
Handles: /login, /logout, /user_management, /create_user, /delete_user
"""
from flask import (
    Blueprint, render_template, request,
    redirect, url_for, session, flash
)
from services.auth_service import (
    authenticate_user, get_all_users, create_user, delete_user
)

auth_bp = Blueprint('auth', __name__)


# ---------------------------------------------------------------------------
# Login / Logout
# ---------------------------------------------------------------------------

@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username        = request.form.get('username', '').strip()
        password        = request.form.get('password', '').strip()
        selected_module = request.form.get('module')  # 'ADM' or 'POS'

        user = authenticate_user(username, password)

        if user:
            session.clear()
            session['user'] = user['username']
            session['role'] = user['role']

            role = user['role'].lower()

            if role == 'admin':
                if selected_module == 'POS':
                    return redirect(url_for('sales.billing'))
                return redirect(url_for('dashboard.index'))

            elif role == 'salesman':
                if selected_module == 'POS':
                    return redirect(url_for('sales.billing'))
                flash('Access Denied: Salesman can only access Billing (POS) module.', 'warning')
                return redirect(url_for('auth.login'))

        else:
            flash('Access Denied: Invalid Username or Password.', 'danger')

    return render_template('login.html')


@auth_bp.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('auth.login'))


# ---------------------------------------------------------------------------
# User Management (Admin only)
# ---------------------------------------------------------------------------

@auth_bp.route('/user_management')
def user_management():
    if session.get('role') != 'admin':
        flash("Unauthorized Access!", "danger")
        return redirect(url_for('auth.login'))

    all_users = get_all_users()
    return render_template('user.html', all_users=all_users)


@auth_bp.route('/create_user', methods=['POST'])
def create_user_route():
    if session.get('role') != 'admin':
        return redirect(url_for('auth.login'))

    username = request.form.get('new_username', '').strip()
    password = request.form.get('new_password', '').strip()
    role     = request.form.get('new_role')

    try:
        create_user(username, password, role)
        flash(f"User '{username}' created successfully!", "success")
    except Exception as e:
        flash(f"Error: {str(e)}", "danger")

    return redirect(url_for('auth.user_management'))


@auth_bp.route('/delete_user/<int:user_id>')
def delete_user_route(user_id):
    if session.get('role') != 'admin':
        return redirect(url_for('auth.login'))

    delete_user(user_id)
    flash("User deleted successfully!", "success")
    return redirect(url_for('auth.user_management'))


# Legacy /add_user route kept for backward compatibility with old templates
@auth_bp.route('/add_user', methods=['POST'])
def add_user():
    if session.get('role') != 'admin':
        return redirect(url_for('auth.login'))

    username = request.form.get('username', '').strip()
    password = request.form.get('password', '').strip()
    role     = request.form.get('role')

    try:
        create_user(username, password, role)
        flash("User added!", "success")
    except Exception:
        flash("User already exists!", "warning")

    return redirect(url_for('auth.user_management'))
