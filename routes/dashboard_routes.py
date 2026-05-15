"""
routes/dashboard_routes.py - Dashboard Blueprint
=================================================
Handles: / (home / dashboard)
"""
from flask import Blueprint, render_template, redirect, url_for, session
from services.sales_service import get_dashboard_data

dashboard_bp = Blueprint('dashboard', __name__)


@dashboard_bp.route('/')
def index():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    data = get_dashboard_data()
    return render_template('dashboard.html', **data)
