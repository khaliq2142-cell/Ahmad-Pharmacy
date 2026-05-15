"""
services/medicine_service.py - Medicine / Inventory Business Logic
===================================================================
All queries and mutations that touch the medicines table live here.
"""
import os
from werkzeug.utils import secure_filename
from database.db import get_db_connection


# ---------------------------------------------------------------------------
# READ operations
# ---------------------------------------------------------------------------

def get_all_medicines(page: int = 1, per_page: int = 50) -> dict:
    """
    Return paginated medicines list plus inventory summary stats.
    """
    offset = (page - 1) * per_page
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT COUNT(*) as total FROM medicines")
        total_count = cursor.fetchone()['total']

        cursor.execute("SELECT SUM(quantity * price) as val FROM medicines")
        total_value = cursor.fetchone()['val'] or 0

        cursor.execute(
            "SELECT COUNT(*) as low FROM medicines WHERE quantity < 5 AND quantity > 0"
        )
        low_stock_count = cursor.fetchone()['low']

        cursor.execute(
            "SELECT * FROM medicines LIMIT %s OFFSET %s",
            (per_page, offset)
        )
        medicines = cursor.fetchall()

        import math
        total_pages = math.ceil(total_count / per_page) if total_count else 1

        return {
            'medicines':      medicines,
            'total_count':    total_count,
            'total_value':    total_value,
            'low_stock_count': low_stock_count,
            'total_pages':    total_pages,
        }
    finally:
        conn.close()


def get_medicine_by_id(med_id: int) -> dict | None:
    """Fetch a single medicine by its primary key."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM medicines WHERE id = %s", (med_id,))
        return cursor.fetchone()
    finally:
        conn.close()


def search_medicines_live(query: str) -> list:
    """
    Real-time search for the billing/POS page.
    Returns id, name, formula, price, quantity, discount, expiry_date.
    Only returns items with quantity > 10.
    """
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        search_term = f"%{query}%"
        cursor.execute(
            """
            SELECT id, name, formula, price, quantity, discount, expiry_date
            FROM medicines
            WHERE (name LIKE %s OR formula LIKE %s) AND quantity > 10
            ORDER BY name ASC
            LIMIT 20
            """,
            (search_term, search_term)
        )
        results = cursor.fetchall()
        # Normalise types for JSON serialisation
        for row in results:
            row['price']    = float(row['price'])    if row['price']    else 0.0
            row['discount'] = float(row['discount']) if row['discount'] else 0.0
            if row['expiry_date']:
                row['expiry_date'] = str(row['expiry_date'])
        return results
    finally:
        conn.close()


def filter_inventory(query: str, filter_type: str, page: int, per_page: int = 50) -> dict:
    """
    Dynamic inventory filter + search for the inventory management page.
    Returns paginated HTML rows, pagination info, and live stats.
    """
    import math
    offset = (page - 1) * per_page
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        # --- Live stat summary (entire table) ---
        cursor.execute("""
            SELECT
                COUNT(*) as total_skus,
                IFNULL(SUM(quantity * price), 0) as total_val,
                (SELECT COUNT(*) FROM medicines WHERE quantity < 5 AND quantity > 0) as low_count
            FROM medicines
        """)
        stats_data = cursor.fetchone()

        # --- Build dynamic WHERE & ORDER clauses ---
        params = []
        where_clause = "WHERE 1=1"
        order_clause = "ORDER BY id DESC"

        if query:
            where_clause += " AND (name LIKE %s OR formula LIKE %s)"
            search_term = f"%{query}%"
            params.extend([search_term, search_term])
            order_clause = "ORDER BY name ASC"
        else:
            filter_map = {
                'expired':    (" AND expiry_date < CURDATE()",         "ORDER BY expiry_date ASC"),
                'low':        (" AND quantity < 5 AND quantity > 0",    "ORDER BY quantity ASC"),
                'out':        (" AND quantity <= 0",                    "ORDER BY id DESC"),
                'price_high': ("",                                      "ORDER BY price DESC"),
                'price_low':  ("",                                      "ORDER BY price ASC"),
            }
            if filter_type in filter_map:
                extra_where, order_clause = filter_map[filter_type]
                where_clause += extra_where

        # Count for pagination
        cursor.execute(f"SELECT COUNT(*) as total FROM medicines {where_clause}", params)
        total_records = cursor.fetchone()['total']
        total_pages   = math.ceil(total_records / per_page) if total_records else 1

        # Fetch current page
        cursor.execute(
            f"SELECT * FROM medicines {where_clause} {order_clause} LIMIT %s OFFSET %s",
            params + [per_page, offset]
        )
        medicines = cursor.fetchall()

        return {
            'medicines':     medicines,
            'total_records': total_records,
            'total_pages':   total_pages,
            'stats':         stats_data,
        }
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# WRITE operations
# ---------------------------------------------------------------------------

def add_or_update_stock(form_data: dict, files: dict, upload_folder: str) -> tuple[bool, str]:
    """
    Insert a new medicine or update stock for an existing one.
    Returns (success: bool, message: str).
    """
    try:
        name       = form_data.get('name', '').strip()
        formula    = form_data.get('formula')
        batch_no   = form_data.get('batch_no')
        company_id = form_data.get('company_id')
        type_id    = form_data.get('type_id')
        packaging  = form_data.get('packaging_type')
        rack_no    = form_data.get('rack_no')
        supplier   = form_data.get('supplier')
        expiry_date = form_data.get('expiry_date')
        discount   = float(form_data.get('discount') or 0)
        bonus_qty  = int(form_data.get('bonus_qty')  or 0)

        if discount > 10:
            return False, "Discount cannot exceed 10%."

        # Quantity
        qty_input = form_data.get('quantity')
        if qty_input and int(qty_input) > 0:
            qty = int(qty_input) + bonus_qty
        else:
            boxes    = int(form_data.get('number_of_boxes')  or 0)
            per_pack = int(form_data.get('items_per_box')    or 0)
            qty      = (boxes * per_pack) + bonus_qty

        p_price = float(form_data.get('purchase_price_box') or 0)
        s_price = float(form_data.get('price')              or 0)

        # Image upload
        image_filename = None
        file = files.get('medicine_image')
        if file and file.filename:
            image_filename = secure_filename(file.filename)
            file.save(os.path.join(upload_folder, image_filename))

        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            cursor.execute(
                "SELECT id, quantity, image FROM medicines WHERE name = %s LIMIT 1",
                (name,)
            )
            existing = cursor.fetchone()

            if existing:
                old_id, old_qty, old_img = existing
                new_qty    = old_qty + qty
                final_img  = image_filename if image_filename else old_img
                cursor.execute("""
                    UPDATE medicines
                    SET quantity = %s, batch_no = %s, expiry_date = %s,
                        price = %s, purchase_price_box = %s, rack_no = %s,
                        supplier = %s, company_id = %s, type_id = %s,
                        packaging_type = %s, formula = %s, image = %s,
                        discount = %s, bonus_qty = %s
                    WHERE id = %s
                """, (new_qty, batch_no, expiry_date, s_price, p_price, rack_no,
                      supplier, company_id, type_id, packaging, formula, final_img,
                      discount, bonus_qty, old_id))
                msg = f'Stock Updated! "{name}" (Total: {new_qty})'
            else:
                cursor.execute("""
                    INSERT INTO medicines
                        (name, formula, company_id, type_id, packaging_type,
                         batch_no, expiry_date, quantity, price,
                         purchase_price_box, rack_no, supplier, image,
                         discount, bonus_qty)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """, (name, formula, company_id, type_id, packaging, batch_no,
                      expiry_date, qty, s_price, p_price, rack_no, supplier,
                      image_filename, discount, bonus_qty))
                old_id = cursor.lastrowid
                msg = f'New Medicine Added: "{name}"'

            # Always add a batch record for new stock
            if qty > 0:
                cursor.execute("""
                    INSERT INTO medicine_batches (medicine_id, batch_no, expiry_date, quantity, cost_price)
                    VALUES (%s, %s, %s, %s, %s)
                """, (old_id, batch_no, expiry_date, qty, p_price))

            conn.commit()
            return True, msg
        finally:
            conn.close()

    except Exception as e:
        return False, f"Error adding stock: {e}"


def update_medicine(med_id: int, form_data: dict) -> None:
    """Update basic medicine fields from the edit form."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            UPDATE medicines
            SET name=%s, formula=%s, batch_no=%s, expiry_date=%s, quantity=%s, price=%s
            WHERE id=%s
        """, (
            form_data['name'], form_data['formula'], form_data['batch_no'],
            form_data['expiry_date'], form_data['quantity'], form_data['price'],
            med_id
        ))
        conn.commit()
    finally:
        conn.close()


def delete_medicine(med_id: int) -> None:
    """Hard-delete a medicine record."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM medicines WHERE id = %s", (med_id,))
        conn.commit()
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Lookup quick-add helpers (companies / types / packagings)
# ---------------------------------------------------------------------------

def _quick_add(table: str, name: str) -> dict:
    """Generic helper to insert or fetch a lookup value."""
    # Whitelist tables to prevent SQL injection
    allowed_tables = {'companies', 'types', 'packagings'}
    if table not in allowed_tables:
        return {'success': False, 'message': 'Invalid table'}

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(f"SELECT id, name FROM {table} WHERE name = %s", (name,))
        existing = cursor.fetchone()
        if existing:
            return {'success': True, 'id': existing[0], 'name': existing[1]}
        cursor.execute(f"INSERT INTO {table} (name) VALUES (%s)", (name,))
        conn.commit()
        return {'success': True, 'id': cursor.lastrowid, 'name': name}
    except Exception as e:
        return {'success': False, 'message': str(e)}
    finally:
        conn.close()


def quick_add_company(name: str) -> dict:
    return _quick_add('companies', name.strip().title())


def quick_add_type(name: str) -> dict:
    return _quick_add('types', name.strip().title())


def quick_add_packing(name: str) -> dict:
    return _quick_add('packagings', name.strip().title())


def get_stock_form_data() -> dict:
    """Return companies, types, packagings and recent medicines for the stock add page."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM companies ORDER BY name ASC")
        companies = cursor.fetchall()

        cursor.execute("SELECT * FROM types ORDER BY name ASC")
        types = cursor.fetchall()

        cursor.execute("SELECT * FROM packagings ORDER BY name ASC")
        packagings = cursor.fetchall()

        cursor.execute("SELECT * FROM medicines ORDER BY updated_at DESC LIMIT 5")
        recents = cursor.fetchall()

        return {
            'companies':  companies,
            'types':      types,
            'packagings': packagings,
            'recents':    recents,
        }
    finally:
        conn.close()
