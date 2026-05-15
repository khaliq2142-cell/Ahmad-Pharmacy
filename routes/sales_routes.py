"""
routes/sales_routes.py - Sales / Billing / POS Blueprint
=========================================================
Handles: /billing, /complete_sale, /print_bill,
         /get_customer_balance, /process_return_entry,
         /reports, /profit_loss
"""
from flask import (
    Blueprint, render_template, request, jsonify,
    redirect, url_for, session
)
from services.sales_service import (
    complete_sale, get_sale_for_print,
    get_sales_report, get_profit_loss_report,
)
from database.db import get_db_connection

sales_bp = Blueprint('sales', __name__)


# ---------------------------------------------------------------------------
# Billing / POS
# ---------------------------------------------------------------------------

@sales_bp.route('/billing')
def billing():
    if 'user' not in session:
        return redirect(url_for('auth.login'))
    return render_template('pos_new.html')


@sales_bp.route('/complete_sale', methods=['POST'])
def complete_sale_route():
    data         = request.json
    cart         = data.get('cart', [])
    customer     = data.get('customer_name', 'Walk-in')
    phone        = data.get('customer_phone', '')
    payment_mode = data.get('payment_mode', 'Cash')
    gst_val      = data.get('gst_percent', 0)
    disc_val     = data.get('discount_amount', 0.0)
    paid_val     = data.get('amount_paid', 0.0)

    from services.sales_service import complete_sale
    result = complete_sale(cart, customer, phone, payment_mode, gst_val, disc_val, paid_val)
    if result.get('status') == 'success':
        return jsonify(result)
    return jsonify(result), 500


# ---------------------------------------------------------------------------
# Print Bill
# ---------------------------------------------------------------------------

@sales_bp.route('/print_bill/<int:sale_id>')
def print_bill(sale_id):
    result = get_sale_for_print(sale_id)
    if not result:
        return "Sale Not Found", 404
    sale, items = result
    return render_template('print_bill.html', sale=sale, items=items)


# ---------------------------------------------------------------------------
# Customer Balance (optional / legacy)
# ---------------------------------------------------------------------------

@sales_bp.route('/get_customer_balance')
def get_customer_balance():
    phone = request.args.get('phone')
    conn  = get_db_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT name, balance FROM customers WHERE phone = %s", (phone,)
        )
        customer = cursor.fetchone()
        if customer:
            return jsonify({'success': True, 'balance': customer['balance'], 'name': customer['name']})
        return jsonify({'success': False, 'balance': 0})
    except Exception:
        return jsonify({'success': False, 'balance': 0})
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Returns
# ---------------------------------------------------------------------------

@sales_bp.route('/process_return_entry', methods=['POST'])
def process_return_entry():
    data = request.json
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        sale_id = data.get('sale_id', None)
        if data['return_type'] == 'Sales Return':
            cursor.execute(
                "UPDATE medicines SET quantity = quantity + %s WHERE id = %s",
                (data['qty'], data['med_id'])
            )
            # Add back to the latest batch
            cursor.execute("SELECT id FROM medicine_batches WHERE medicine_id = %s ORDER BY id DESC LIMIT 1", (data['med_id'],))
            batch = cursor.fetchone()
            if batch:
                cursor.execute("UPDATE medicine_batches SET quantity = quantity + %s WHERE id = %s", (data['qty'], batch[0]))
        else:
            cursor.execute(
                "UPDATE medicines SET quantity = quantity - %s WHERE id = %s",
                (data['qty'], data['med_id'])
            )
            # Deduct from latest batch
            cursor.execute("SELECT id FROM medicine_batches WHERE medicine_id = %s ORDER BY id DESC LIMIT 1", (data['med_id'],))
            batch = cursor.fetchone()
            if batch:
                cursor.execute("UPDATE medicine_batches SET quantity = quantity - %s WHERE id = %s", (data['qty'], batch[0]))

        cursor.execute("""
            INSERT INTO returns (sale_id, medicine_name, quantity, reason, return_type, return_date)
            VALUES (%s, %s, %s, %s, %s, NOW())
        """, (sale_id, data['med_name'], data['qty'], data['reason'], data['return_type']))

        conn.commit()
        return jsonify({'status': 'success', 'message': 'Return Processed Successfully'})
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------

@sales_bp.route('/reports')
def reports():
    if session.get('role') != 'admin':
        return redirect(url_for('auth.login'))

    period = request.args.get('period', 'today')
    data   = get_sales_report(period)
    return render_template(
        'reports.html',
        recent_sales=data['recent_sales'],
        data={
            'total_sale':   data['total_sale'],
            'total_profit': data['total_profit'],
            'total_bills':  data['total_bills'],
            'period_label': data['period_label'],
        },
    )


@sales_bp.route('/profit_loss')
def profit_loss_report():
    if 'user' not in session:
        return redirect(url_for('auth.login'))

    data = get_profit_loss_report()
    return render_template('reports.html', **data)
# ---------------------------------------------------------------------------
# Hold / Resume Transaction
# ---------------------------------------------------------------------------

@sales_bp.route('/hold_sale', methods=['POST'])
def hold_sale():
    data = request.json
    cart = data.get('cart', [])
    customer = data.get('customer_name', 'Walk-in')
    phone = data.get('customer_phone', '')
    
    if not cart:
        return jsonify({'status': 'error', 'message': 'Cart is empty'}), 400

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        # Insert into held_sales
        cursor.execute("""
            INSERT INTO held_sales (customer_name, phone, total_amount, held_date)
            VALUES (%s, %s, %s, NOW())
        """, (customer, phone, 0)) # Total will be calculated by items or ignored for hold
        held_id = cursor.lastrowid

        # Insert items
        for item in cart:
            cursor.execute("""
                INSERT INTO held_sale_items (held_id, medicine_id, quantity, price, discount)
                VALUES (%s, %s, %s, %s, %s)
            """, (held_id, item.get('id'), item.get('qty'), item.get('rate'), item.get('disc')))
        
        conn.commit()
        return jsonify({'status': 'success', 'message': 'Sale put on hold', 'held_id': held_id})
    except Exception as e:
        conn.rollback()
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        conn.close()

@sales_bp.route('/get_held_sales')
def get_held_sales():
    conn = get_db_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM held_sales ORDER BY held_date DESC")
        held = cursor.fetchall()
        return jsonify(held)
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        conn.close()

@sales_bp.route('/resume_sale/<int:held_id>')
def resume_sale(held_id):
    conn = get_db_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        # Get items
        cursor.execute("""
            SELECT hsi.*, m.name, m.code 
            FROM held_sale_items hsi
            JOIN medicines m ON hsi.medicine_id = m.id
            WHERE hsi.held_id = %s
        """, (held_id,))
        items = cursor.fetchall()
        
        # Get customer info
        cursor.execute("SELECT customer_name, phone FROM held_sales WHERE id = %s", (held_id,))
        held_info = cursor.fetchone()

        if not items:
            return jsonify({'status': 'error', 'message': 'No items found for this hold'}), 404

        # Delete from held after resume
        cursor.execute("DELETE FROM held_sales WHERE id = %s", (held_id,))
        conn.commit()

        return jsonify({
            'status': 'success',
            'items': items,
            'customer_name': held_info['customer_name'] if held_info else 'Walk-in',
            'customer_phone': held_info['phone'] if held_info else ''
        })
    except Exception as e:
        conn.rollback()
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        conn.close()
