"""
services/sales_service.py - Sales / Billing Business Logic
===========================================================
All sale-recording, profit calculation, and reporting queries.
"""
from datetime import datetime, timedelta
from database.db import get_db_connection


# ---------------------------------------------------------------------------
# Complete a sale (POS / Billing)
# ---------------------------------------------------------------------------

def complete_sale(cart: list, customer: str, phone: str,
                  payment_mode: str, gst_val: float, discount_amount: float = 0.0,
                  amount_paid: float = 0.0) -> dict:
    """
    Save a complete sale to the database:
    1. Register/Find Customer context in `customers` table
    2. Insert into sales + sale_items tables
    3. Update Inventory automatically based on batches / ids
    """
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        # Customer linkage
        customer_id = None
        # Cleaned customer data
        customer_name = customer.strip() if customer else "Walk-in"
        phone_num = phone.strip() if phone else ""

        if phone_num:
            # Check existing customer
            cursor.execute("SELECT id FROM customers WHERE phone = %s", (phone_num,))
            cust_res = cursor.fetchone()
            if cust_res:
                customer_id = cust_res['id']
            else:
                cursor.execute("INSERT INTO customers (name, phone) VALUES (%s, %s)", (customer_name, phone_num))
                customer_id = cursor.lastrowid
        else:
            if customer_name and customer_name.lower() != "walk-in":
                cursor.execute("INSERT INTO customers (name) VALUES (%s)", (customer_name,))
                customer_id = cursor.lastrowid

        # Totals and Cost tracking
        total_bill = sum(float(item['total']) for item in cart)
        discounted_bill = total_bill - discount_amount
        gst_amount = discounted_bill * (gst_val / 100)
        grand_total = discounted_bill + gst_amount

        total_profit = 0.0
        
        # Insert Sales
        balance = max(0, grand_total - amount_paid)
        
        cursor.execute("""
            INSERT INTO sales
                (customer_name, phone, total_amount, discount, profit, payment_method, gst_percent, amount_paid, balance, sale_date, customer_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), %s)
        """, (customer_name, phone_num, grand_total, discount_amount, 0, payment_mode, gst_val, amount_paid, balance, customer_id))
        sale_id = cursor.lastrowid

        # Update customer balance and name
        if customer_id:
            cursor.execute("UPDATE customers SET name = %s, balance = balance + %s WHERE id = %s", (customer_name, balance, customer_id))


        # Insert Items & Calc Profit dynamically
        for item in cart:
            cart_qty = int(item['qty'])
            cart_price = float(item['price'])
            
            # Check negative stock triggers
            cursor.execute("SELECT quantity, name FROM medicines WHERE id = %s", (item['id'],))
            med = cursor.fetchone()
            if not med or med['quantity'] < cart_qty:
                raise ValueError(f"Insufficient stock for {med['name'] if med else 'item'}. Available: {med['quantity'] if med else 0}")
                
            cursor.execute("UPDATE medicines SET quantity = quantity - %s WHERE id = %s", (cart_qty, item['id']))
            
            # FIFO Batch Deduction
            cursor.execute("SELECT id, quantity, cost_price FROM medicine_batches WHERE medicine_id = %s AND quantity > 0 ORDER BY expiry_date ASC", (item['id'],))
            batches = cursor.fetchall()
            
            item_cost = 0.0
            qty_to_deduct = cart_qty
            for b in batches:
                if qty_to_deduct <= 0:
                    break
                deduct = min(b['quantity'], qty_to_deduct)
                cursor.execute("UPDATE medicine_batches SET quantity = quantity - %s WHERE id = %s", (deduct, b['id']))
                item_cost += float(b['cost_price'] or 0) * deduct
                qty_to_deduct -= deduct
                
            # Fallback if no batches found (legacy data)
            if qty_to_deduct > 0:
                cursor.execute("SELECT purchase_price_box FROM medicines WHERE id = %s", (item['id'],))
                fallback = cursor.fetchone()
                fallback_cost = float(fallback['purchase_price_box'] or 0) if fallback else 0.0
                item_cost += fallback_cost * qty_to_deduct
                
            item_rev = float(item['total'])
            total_profit += (item_rev - item_cost)

            cursor.execute("""
                INSERT INTO sale_items (sale_id, medicine_id, quantity, price, discount)
                VALUES (%s, %s, %s, %s, %s)
            """, (sale_id, item['id'], cart_qty, cart_price, float(item['disc'])))

        # Adjust final profit ratio factoring in global bill discount overhead
        global_loss = discount_amount
        final_profit = total_profit - global_loss
        
        cursor.execute("UPDATE sales SET profit = %s WHERE id = %s", (final_profit, sale_id))
        
        conn.commit()
        return {'status': 'success', 'sale_id': sale_id}

    except Exception as e:
        conn.rollback()
        print(f"[SALES ERROR] {e}")
        return {'status': 'error', 'message': str(e)}
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Print bill data
# ---------------------------------------------------------------------------

def get_sale_for_print(sale_id: int) -> tuple | None:
    """
    Fetch sale header + items for the print-bill page.
    Returns (sale_dict, items_list) or None if not found.
    """
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM sales WHERE id = %s", (sale_id,))
        sale = cursor.fetchone()
        if not sale:
            return None

        cursor.execute("""
            SELECT si.quantity AS qty, si.discount AS disc, si.price AS total, m.name
            FROM sale_items si
            JOIN medicines m ON si.medicine_id = m.id
            WHERE si.sale_id = %s
        """, (sale_id,))
        items = cursor.fetchall()
        return sale, items
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------

def get_sales_report(period: str) -> dict:
    """
    Aggregate sales data for a given period: 'today', 'weekly', 'monthly', 'yearly'.
    Returns dict with recent_sales list and summary stats.
    """
    query_map = {
        'today':   "DATE(sale_date) = CURDATE()",
        'weekly':  "DATE(sale_date) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)",
        'monthly': "MONTH(sale_date) = MONTH(CURDATE()) AND YEAR(sale_date) = YEAR(CURDATE())",
        'yearly':  "YEAR(sale_date) = YEAR(CURDATE())",
    }
    date_filter = query_map.get(period, query_map['today'])

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            f"SELECT * FROM sales WHERE {date_filter} ORDER BY sale_date DESC"
        )
        recent_sales = cursor.fetchall()

        cursor.execute(f"""
            SELECT
                SUM(total_amount - discount) AS revenue,
                SUM(profit)                  AS profit,
                COUNT(*)                     AS bills
            FROM sales
            WHERE {date_filter}
        """)
        stats = cursor.fetchone()

        return {
            'recent_sales': recent_sales,
            'total_sale':   float(stats['revenue'] or 0),
            'total_profit': float(stats['profit']  or 0),
            'total_bills':  stats['bills'] or 0,
            'period_label': period.capitalize(),
        }
    finally:
        conn.close()


def get_profit_loss_report() -> dict:
    """
    Today's profit & loss summary including expenses.
    """
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT
                IFNULL(SUM(total_amount), 0) AS total_sales,
                IFNULL(SUM(profit),       0) AS gross_profit,
                COUNT(id)                    AS total_bills
            FROM sales
            WHERE DATE(sale_date) = CURDATE()
        """)
        sales_data = cursor.fetchone()

        cursor.execute(
            "SELECT IFNULL(SUM(amount), 0) AS total_exp FROM expenses WHERE DATE(date) = CURDATE()"
        )
        exp_data = cursor.fetchone()

        cursor.execute(
            "SELECT * FROM expenses WHERE DATE(date) = CURDATE() ORDER BY date DESC"
        )
        exp_list = cursor.fetchall()

        sales    = float(sales_data['total_sales'])
        gross    = float(sales_data['gross_profit'])
        expenses = float(exp_data['total_exp'])
        net      = gross - expenses
        bills    = sales_data['total_bills']

        return {
            'sales': sales, 'gross': gross, 'expenses': expenses,
            'net': net, 'bills': bills, 'exp_list': exp_list,
        }
    except Exception as e:
        print(f"[P&L ERROR] {e}")
        return {
            'sales': 0, 'gross': 0, 'expenses': 0,
            'net': 0, 'bills': 0, 'exp_list': [],
        }
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Dashboard aggregates
# ---------------------------------------------------------------------------

def get_dashboard_data() -> dict:
    """Return all KPI figures and chart data for the dashboard."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT COUNT(*) AS c FROM medicines")
        total_items = cursor.fetchone()['c']

        cursor.execute(
            "SELECT SUM(total_amount - discount) AS s FROM sales WHERE DATE(sale_date) = CURDATE()"
        )
        res = cursor.fetchone()
        today_sale = float(res['s']) if res and res['s'] else 0

        cursor.execute(
            "SELECT COUNT(*) AS c FROM medicines WHERE quantity > 0 AND quantity <= 5"
        )
        low_stock = cursor.fetchone()['c']

        cursor.execute(
            "SELECT COUNT(*) AS c FROM medicines WHERE expiry_date <= CURDATE()"
        )
        expiring_count = cursor.fetchone()['c']

        cursor.execute("SELECT COUNT(*) AS c FROM medicines WHERE quantity > 5")
        in_stock = cursor.fetchone()['c']

        cursor.execute("SELECT COUNT(*) AS c FROM medicines WHERE quantity = 0")
        out_of_stock = cursor.fetchone()['c']

        # Weekly chart
        weekly_data, days_labels = [], []
        for i in range(6, -1, -1):
            target_date = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
            cursor.execute(
                "SELECT SUM(total_amount - discount) AS s FROM sales WHERE DATE(sale_date) = %s",
                (target_date,)
            )
            res = cursor.fetchone()
            sale = float(res['s']) if res and res['s'] else 0
            weekly_data.append(sale)
            days_labels.append(datetime.strptime(target_date, '%Y-%m-%d').strftime('%a'))

        cursor.execute("SELECT * FROM sales ORDER BY sale_date DESC LIMIT 5")
        recent_sales = cursor.fetchall()

        return {
            'total_items':    total_items,
            'today_sale':     today_sale,
            'low_stock':      low_stock,
            'expiring_count': expiring_count,
            'in_stock':       in_stock,
            'out_of_stock':   out_of_stock,
            'weekly_data':    weekly_data,
            'days_labels':    days_labels,
            'recent_sales':   recent_sales,
        }
    finally:
        conn.close()
