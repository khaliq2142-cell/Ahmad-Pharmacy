"""
routes/other_routes.py - Miscellaneous Blueprint
=================================================
Handles: /expenses, /add_expense,
         /suppliers, /add_supplier, /delete_supplier,
         /returns (page), /process_return (old form),
         /purchase, /purchase_entry, /save_complete_purchase,
         /api/get_supplier_items/<supplier>
"""
from datetime import datetime, date as date_type
from flask import (
    Blueprint, render_template, request, jsonify,
    redirect, url_for, session, flash
)
from database.db import get_db_connection

other_bp = Blueprint('other', __name__)


# ---------------------------------------------------------------------------
# Expenses
# ---------------------------------------------------------------------------

@other_bp.route('/expenses')
def expenses_page():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM expenses ORDER BY date DESC LIMIT 20")
    expenses = cursor.fetchall()
    conn.close()
    return render_template('expenses.html', expenses=expenses)


@other_bp.route('/add_expense', methods=['POST'])
def add_expense():
    if session.get('role') != 'admin':
        return redirect(url_for('auth.login'))

    title    = request.form['title']
    amount   = float(request.form['amount'])
    category = request.form['category']

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO expenses (title, amount, category) VALUES (%s, %s, %s)",
        (title, amount, category)
    )
    conn.commit()
    conn.close()
    flash("Expense recorded!", "success")
    return redirect(url_for('other.expenses_page'))


# ---------------------------------------------------------------------------
# Suppliers
# ---------------------------------------------------------------------------

@other_bp.route('/suppliers')
def suppliers_page():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM suppliers ORDER BY company_name ASC")
    suppliers = cursor.fetchall()
    conn.close()
    return render_template('suppliers.html', suppliers=suppliers)


@other_bp.route('/add_supplier', methods=['POST'])
def add_supplier():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    company = request.form['company_name']
    person  = request.form['contact_person']
    phone   = request.form['phone']
    address = request.form['address']

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO suppliers (company_name, contact_person, phone, address) VALUES (%s,%s,%s,%s)",
        (company, person, phone, address)
    )
    conn.commit()
    conn.close()
    flash(f"Supplier {company} added successfully!", "success")
    return redirect(url_for('other.suppliers_page'))


@other_bp.route('/delete_supplier/<int:sup_id>')
def delete_supplier(sup_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM suppliers WHERE id = %s", (sup_id,))
    conn.commit()
    conn.close()
    return redirect(url_for('other.suppliers_page'))


# ---------------------------------------------------------------------------
# Returns (page + old form-based process)
# ---------------------------------------------------------------------------

@other_bp.route('/returns')
def returns_page():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM returns ORDER BY return_date DESC LIMIT 30")
    returns = cursor.fetchall()
    conn.close()
    return render_template('returns.html', returns=returns)


@other_bp.route('/process_return', methods=['POST'])
def process_return():
    if not session.get('user'):
        return redirect(url_for('auth.login'))

    med_name = request.form.get('medicine_name')
    qty      = int(request.form.get('quantity'))
    reason   = request.form.get('reason', 'Not Specified')

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "UPDATE medicines SET quantity = quantity + %s WHERE name = %s",
            (qty, med_name)
        )
        cursor.execute(
            "INSERT INTO returns (medicine_name, quantity, reason) VALUES (%s, %s, %s)",
            (med_name, qty, reason)
        )
        conn.commit()
        flash(f"Success: {qty} units of {med_name} returned to stock!", "success")
    except Exception as e:
        conn.rollback()
        flash(f"Error processing return: {str(e)}", "danger")
    finally:
        conn.close()

    return redirect(url_for('other.returns_page'))


# ---------------------------------------------------------------------------
# Purchases
# ---------------------------------------------------------------------------

@other_bp.route('/purchase')
def purchase_page():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM purchases ORDER BY date DESC LIMIT 10")
    purchases = cursor.fetchall()
    conn.close()
    return render_template('purchase.html', purchases=purchases)


@other_bp.route('/purchase_entry')
def purchase_entry():
    if 'user' not in session:
        return redirect(url_for('auth.login'))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, name, price FROM medicines")
    meds = cursor.fetchall()
    cursor.execute("SELECT id, name FROM companies")
    sups = cursor.fetchall()
    conn.close()

    now_id   = datetime.now().strftime("%H%M%S")
    today    = date_type.today().strftime("%Y-%m-%d")
    return render_template(
        'purchase_entry.html',
        medicines=meds,
        suppliers=sups,
        now_id=now_id,
        today_date=today,
    )


@other_bp.route('/save_complete_purchase', methods=['POST'])
def save_complete_purchase():
    conn = None
    try:
        sup    = request.form.get('supplier', '').strip()
        med    = request.form.get('medicine_name', '').strip()
        batch  = request.form.get('batch_no', '').strip()
        qty    = int(request.form.get('quantity', '0') or 0)
        cost   = float(request.form.get('cost_price', '0') or 0)
        sale   = float(request.form.get('sale_price', '0') or 0)
        expiry = request.form.get('expiry_date')

        if not med or not sup:
            return jsonify({'status': 'error', 'message': 'Medicine/Supplier Name missing!'}), 400

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            INSERT INTO purchases (supplier, medicine_name, batch_no, quantity, cost_price, date)
            VALUES (%s, %s, %s, %s, %s, NOW())
        """, (sup, med, batch, qty, cost))

        cursor.execute(
            "SELECT id, quantity FROM medicines WHERE LOWER(name) = LOWER(%s)", (med,)
        )
        existing = cursor.fetchone()

        if existing:
            med_id = existing['id']
            new_qty = int(existing['quantity']) + qty
            cursor.execute("""
                UPDATE medicines
                SET quantity = %s, price = %s, expiry_date = %s, batch_no = %s, purchase_price_box = %s
                WHERE id = %s
            """, (new_qty, sale, expiry, batch, cost, med_id))
        else:
            cursor.execute("""
                INSERT INTO medicines (name, quantity, price, expiry_date, batch_no, purchase_price_box)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (med, qty, sale, expiry, batch, cost))
            med_id = cursor.lastrowid
            
        cursor.execute("""
            INSERT INTO medicine_batches (medicine_id, batch_no, expiry_date, quantity, cost_price)
            VALUES (%s, %s, %s, %s, %s)
        """, (med_id, batch, expiry, qty, cost))

        conn.commit()
        return jsonify({'status': 'success', 'message': 'Stock Synced Successfully!'})

    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        if conn:
            conn.close()


@other_bp.route('/api/get_supplier_items/<supplier>')
def api_get_supplier_items(supplier):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute(
        "SELECT DISTINCT medicine_name FROM purchases WHERE supplier = %s", (supplier,)
    )
    items = cursor.fetchall()
    conn.close()
    return jsonify(items)
