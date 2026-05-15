"""
routes/medicine_routes.py - Medicine / Inventory Blueprint
===========================================================
Handles: /inventory, /new_stock_add, /add_stock, /edit_medicine,
         /delete_medicine, /search_medicine_live, /filter_inventory,
         /search_inventory, /quick_add_*, /export_inventory,
         /expiry_alerts, /short_stock, /audit, /submit_audit
"""
import io
import csv
from flask import (
    Blueprint, render_template, request, jsonify,
    redirect, url_for, session, flash, make_response, current_app
)
from services.medicine_service import (
    get_all_medicines, get_medicine_by_id, search_medicines_live,
    filter_inventory, add_or_update_stock, update_medicine, delete_medicine,
    quick_add_company, quick_add_type, quick_add_packing, get_stock_form_data,
)
from database.db import get_db_connection

medicine_bp = Blueprint('medicine', __name__)

# ---------------------------------------------------------------------------
# Helper: require login
# ---------------------------------------------------------------------------
def _require_login():
    if 'user' not in session:
        return redirect(url_for('auth.login'))
    return None


# ---------------------------------------------------------------------------
# Inventory list (paginated)
# ---------------------------------------------------------------------------

@medicine_bp.route('/inventory')
def inventory():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    page = request.args.get('page', 1, type=int)
    data = get_all_medicines(page=page)
    return render_template(
        'inventory.html',
        medicines=data['medicines'],
        page=page,
        total_pages=data['total_pages'],
        total_count=data['total_count'],
        low_stock_count=data['low_stock_count'],
        total_value=data['total_value'],
    )


# ---------------------------------------------------------------------------
# New Stock Add page & save  
# ---------------------------------------------------------------------------

@medicine_bp.route('/new_stock_add', methods=['GET'])
def new_stock_add():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    data = get_stock_form_data()
    return render_template(
        'new_stock_add.html',
        companies=data['companies'],
        types=data['types'],
        packagings=data['packagings'],
        recents=data['recents'],
    )


@medicine_bp.route('/add_stock', methods=['POST'])
def add_stock():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    success, msg = add_or_update_stock(
        form_data=request.form,
        files=request.files,
        upload_folder=current_app.config['UPLOAD_FOLDER'],
    )
    flash(msg, 'success' if success else 'danger')
    return redirect(url_for('medicine.new_stock_add'))


# ---------------------------------------------------------------------------
# Edit / Delete medicine
# ---------------------------------------------------------------------------

@medicine_bp.route('/edit_medicine/<int:med_id>', methods=['GET', 'POST'])
def edit_medicine(med_id):
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    if request.method == 'POST':
        update_medicine(med_id, request.form)
        flash('Medicine updated successfully!', 'success')
        return redirect(url_for('medicine.inventory'))

    medicine = get_medicine_by_id(med_id)
    return render_template('edit_medicine.html', m=medicine)


@medicine_bp.route('/delete_medicine/<int:med_id>', methods=['POST'])
def delete_medicine_route(med_id):
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    try:
        delete_medicine(med_id)
        flash('Medicine Deleted Successfully!', 'success')
    except Exception as e:
        flash(f'Error deleting item: {e}', 'danger')

    return redirect(url_for('medicine.inventory'))


# ---------------------------------------------------------------------------
# Search / Filter APIs (AJAX)
# ---------------------------------------------------------------------------

@medicine_bp.route('/search_medicine_live')
def search_medicine_live():
    query = request.args.get('q', '').strip()
    if not query:
        return jsonify([])

    try:
        results = search_medicines_live(query)
        return jsonify(results)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@medicine_bp.route('/filter_inventory')
@medicine_bp.route('/search_inventory')
def inventory_api():
    try:
        query       = request.args.get('q', '').strip()
        filter_type = request.args.get('type', 'all')
        page        = request.args.get('page', 1, type=int)

        result = filter_inventory(query, filter_type, page)
        medicines    = result['medicines']
        stats_data   = result['stats']
        total_pages  = result['total_pages']
        total_records = result['total_records']

        # Build HTML rows (kept here as it's view-level rendering)
        html = ''
        for m in medicines:
            qty = m['quantity']
            if qty <= 0:
                badge = '<span class="badge bg-danger">OUT OF STOCK</span>'
            elif qty < 5:
                badge = (f'<div class="h5 fw-bold m-0 text-warning">{qty}</div>'
                         '<small class="text-danger">Low</small>')
            else:
                badge = f'<div class="h5 fw-bold m-0 text-dark">{qty}</div>'

            formula      = m['formula'] if m['formula'] else 'N/A'
            initials     = m['name'][:2].upper()

            html += f"""
            <tr class="kb-row">
                <td class="ps-4">
                    <div class="d-flex align-items-center">
                        <div class="me-3">
                            <div class="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width:40px;height:40px;font-size:12px;">
                                {initials}
                            </div>
                        </div>
                        <div>
                            <div class="fw-800 text-dark" style="font-size:14px;">{m['name']}</div>
                            <small class="text-muted"><i class="fas fa-flask me-1 text-info"></i>{formula}</small>
                        </div>
                    </div>
                </td>
                <td>
                    <div class="badge bg-light text-dark border small">{m['batch_no'] or 'N/A'}</div>
                    <div class="small fw-bold text-danger mt-1">{m['expiry_date']}</div>
                </td>
                <td>
                    <div class="fw-bold">{m['rack_no'] or '-'}</div>
                    <div class="small text-muted">{m['packaging_type'] or 'Unit'}</div>
                </td>
                <td>
                    <div class="d-flex flex-column">
                        <small class="text-muted">Cost: {m['purchase_price_box'] or 0}</small>
                        <span class="fw-bold text-success">Sale: {m['price']}</span>
                    </div>
                </td>
                <td class="text-center">{badge}</td>
                <td class="text-center">
                    <div class="btn-group shadow-sm">
                        <a href="/edit_medicine/{m['id']}" class="btn btn-sm btn-white text-primary border"><i class="fas fa-pen"></i></a>
                        <button type="button" class="btn btn-sm btn-white text-danger border delete-btn" data-id="{m['id']}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
            """

        return jsonify({
            'html':       html or '<tr><td colspan="6" class="text-center py-5">No items found.</td></tr>',
            'pages':      total_pages,
            'current':    page,
            'total_items': total_records,
            'stats': {
                'total_skus': stats_data['total_skus'] or 0,
                'low_stock':  stats_data['low_count']  or 0,
                'total_val':  "{:,.0f}".format(stats_data['total_val'] or 0),
            },
        })

    except Exception as e:
        print(f"[INVENTORY API ERROR] {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500


# ---------------------------------------------------------------------------
# Quick-add lookups
# ---------------------------------------------------------------------------

@medicine_bp.route('/quick_add_company', methods=['POST'])
def quick_add_company_route():
    try:
        name   = request.get_json().get('name', '')
        result = quick_add_company(name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})


@medicine_bp.route('/quick_add_type', methods=['POST'])
def quick_add_type_route():
    try:
        name   = request.get_json().get('name', '')
        result = quick_add_type(name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})


@medicine_bp.route('/quick_add_packing', methods=['POST'])
def quick_add_packing_route():
    try:
        name   = request.get_json().get('name', '')
        result = quick_add_packing(name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})


# ---------------------------------------------------------------------------
# Export to CSV / Excel
# ---------------------------------------------------------------------------

@medicine_bp.route('/export_inventory')
def export_inventory():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM medicines ORDER BY name ASC")
    medicines = cursor.fetchall()
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        'ID', 'Medicine Name', 'Formula', 'Batch No', 'Expiry Date',
        'Rack No', 'Packing', 'Purchase Price', 'Sale Price', 'Quantity', 'Bonus Qty'
    ])
    for m in medicines:
        writer.writerow([
            m['id'], m['name'], m['formula'], m['batch_no'], m['expiry_date'],
            m['rack_no'], m['packaging_type'], m['purchase_price_box'],
            m['price'], m['quantity'], m.get('bonus_qty', 0),
        ])

    output.seek(0)
    response = make_response(output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=Inventory_Report.csv"
    response.headers["Content-type"] = "text/csv"
    return response


# ---------------------------------------------------------------------------
# Expiry Alerts
# ---------------------------------------------------------------------------

@medicine_bp.route('/expiry_alerts')
def expiry_alerts_page():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT id, name, batch_no, expiry_date, quantity, rack_no, price,
               DATEDIFF(expiry_date, CURDATE()) AS days_left
        FROM medicines
        WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 6 MONTH)
        ORDER BY expiry_date ASC
    """)
    items = cursor.fetchall()
    conn.close()

    expired_count    = len([i for i in items if i['days_left'] is not None and i['days_left'] <= 0])
    near_expiry_count = len([i for i in items if i['days_left'] is not None and i['days_left'] > 0])

    return render_template(
        'expiry_alerts.html',
        items=items,
        expired_count=expired_count,
        near_expiry_count=near_expiry_count,
    )


# ---------------------------------------------------------------------------
# Short Stock
# ---------------------------------------------------------------------------

@medicine_bp.route('/short_stock')
def short_stock_page():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM medicines WHERE quantity <= 10 ORDER BY quantity ASC")
    short_items = cursor.fetchall()
    cursor.execute("SELECT DISTINCT supplier FROM medicines WHERE supplier IS NOT NULL")
    suppliers = cursor.fetchall()
    conn.close()
    return render_template('short_stock.html', items=short_items, suppliers=suppliers)


# ---------------------------------------------------------------------------
# Audit
# ---------------------------------------------------------------------------

@medicine_bp.route('/audit')
def audit_page():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT name, quantity FROM medicines")
    medicines = cursor.fetchall()
    cursor.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 20")
    logs = cursor.fetchall()
    conn.close()
    return render_template('audit.html', medicines=medicines, logs=logs)


@medicine_bp.route('/submit_audit', methods=['POST'])
def submit_audit():
    redirect_resp = _require_login()
    if redirect_resp:
        return redirect_resp

    med_name = request.form.get('medicine_name')
    phy_qty  = request.form.get('physical_qty')
    reason   = request.form.get('reason')
    operator = session.get('user')

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT quantity FROM medicines WHERE name = %s", (med_name,))
        res     = cursor.fetchone()
        sys_qty = res['quantity'] if res else 0
        diff    = int(phy_qty) - sys_qty

        cursor.execute("UPDATE medicines SET quantity = %s WHERE name = %s", (phy_qty, med_name))
        cursor.execute("""
            INSERT INTO audit_logs
                (medicine_name, system_qty, physical_qty, diff, operator, remarks, audit_date)
            VALUES (%s, %s, %s, %s, %s, %s, NOW())
        """, (med_name, sys_qty, phy_qty, diff, operator, reason))
        conn.commit()
    except Exception as e:
        conn.rollback()
        flash(f"Audit error: {e}", "danger")
    finally:
        conn.close()

    return redirect(url_for('medicine.audit_page'))
