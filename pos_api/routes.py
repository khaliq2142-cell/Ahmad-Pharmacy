"""
pos_api/routes.py — Flask blueprint exposing the POS / GRN APIs.

Endpoints
---------
GET  /api/pos/products                   list/search products
GET  /api/pos/products/<code>            single product detail
GET  /api/pos/products/<id>/batches      batches available for sale (FIFO order)
GET  /api/pos/products/<id>/history      sales history
GET  /api/pos/inventory                  full stock report

POST /api/pos/sales                      create sale (FIFO deduct)
GET  /api/pos/sales                      list sales
GET  /api/pos/sales/<receipt_no>         single receipt detail
POST /api/pos/sales/<receipt_no>/return  partial/full return

POST /api/pos/purchase                   create GRN
GET  /api/pos/purchase                   list GRNs
GET  /api/pos/purchase/<grn_no>          single GRN detail

GET  /api/pos/customers                  list customers
POST /api/pos/customers                  create customer
GET  /api/pos/suppliers                  list suppliers
POST /api/pos/suppliers                  create supplier

POST /api/pos/calc/line                  calculate single line (preview)
POST /api/pos/calc/cart                  calculate full cart totals
"""
from datetime import datetime
from flask import Blueprint, jsonify, request

from .db import get_conn, db_cursor
from .finance import (
    compute_line, receipt_totals,
    purchase_total_cost, effective_unit_cost, derive_sp,
)
from .inventory import (
    fifo_pick, consume_batches, restock,
    total_stock, weighted_cp, InsufficientStockError,
)

pos_api = Blueprint("pos_api", __name__, url_prefix="/api/pos")


# ----------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------
def _row(r):
    return dict(r) if r else None


def _rows(rs):
    return [dict(r) for r in rs]


def _next_receipt_no(cur) -> str:
    cur.execute("SELECT COUNT(*) AS c FROM sales")
    n = int(cur.fetchone()["c"]) + 1
    return f"INV-{n:06d}"


def _next_grn_no(cur) -> str:
    cur.execute("SELECT COUNT(*) AS c FROM purchases")
    n = int(cur.fetchone()["c"]) + 1
    return f"GRN-{n:06d}"


# ======================================================================
# PRODUCTS
# ======================================================================
@pos_api.get("/products")
def list_products():
    q = (request.args.get("q") or "").strip().lower()
    limit = int(request.args.get("limit") or 200)
    conn = get_conn()
    cur = conn.cursor()
    if q:
        like = f"%{q}%"
        cur.execute(
            """SELECT p.*,
                      COALESCE((SELECT SUM(qty_remaining) FROM batches b WHERE b.product_id = p.id), 0) AS stock
                 FROM products p
                WHERE LOWER(p.product_code) LIKE ?
                   OR LOWER(p.product_name) LIKE ?
                   OR LOWER(p.generic)      LIKE ?
                   OR LOWER(p.manufacturer) LIKE ?
                ORDER BY p.product_name LIMIT ?""",
            (like, like, like, like, limit),
        )
    else:
        cur.execute(
            """SELECT p.*,
                      COALESCE((SELECT SUM(qty_remaining) FROM batches b WHERE b.product_id = p.id), 0) AS stock
                 FROM products p
                ORDER BY p.product_name LIMIT ?""",
            (limit,),
        )
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"products": rows, "count": len(rows)})


@pos_api.get("/products/<code>")
def get_product(code):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM products WHERE product_code = ?", (code,))
    p = _row(cur.fetchone())
    if not p:
        conn.close()
        return jsonify({"error": "Product not found"}), 404
    p["stock"] = total_stock(cur, p["id"])
    conn.close()
    return jsonify(p)


@pos_api.get("/products/<int:pid>/batches")
def product_batches(pid):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """SELECT id, batch_no, expiry_date, cost_price, sale_price,
                  qty_received, qty_remaining, received_at
             FROM batches
            WHERE product_id = ? AND qty_remaining > 0
            ORDER BY date(expiry_date) ASC, received_at ASC""",
        (pid,),
    )
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"batches": rows})


@pos_api.get("/products/<int:pid>/history")
def product_history(pid):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """SELECT s.receipt_no, s.sale_date, si.qty, si.rate, si.discount, si.total
             FROM sale_items si JOIN sales s ON s.id = si.sale_id
            WHERE si.product_id = ?
            ORDER BY s.sale_date DESC LIMIT 200""",
        (pid,),
    )
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"history": rows})


@pos_api.get("/inventory")
def inventory():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """SELECT p.id, p.product_code, p.product_name, p.unit, p.sale_price,
                  COALESCE(SUM(b.qty_remaining), 0) AS stock,
                  COALESCE(SUM(b.qty_remaining * b.cost_price), 0) AS stock_value
             FROM products p LEFT JOIN batches b ON b.product_id = p.id
            GROUP BY p.id
            ORDER BY p.product_name"""
    )
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"inventory": rows})


# ======================================================================
# SALES
# ======================================================================
@pos_api.post("/sales")
def create_sale():
    """
    Body:
    {
      "customer_name": "...", "salesperson": "Admin",
      "payment_mode": "Cash",
      "receipt_disc": 0, "adjustment": 0, "sales_tax": 0,
      "cash_received": 0,
      "comments": "...",
      "force_negative_margin": false,
      "items": [
        { "product_code": "MED001", "qty": 3,
          "rate": 150, "u_discount": 5,
          "is_return": false }
      ]
    }
    """
    data = request.get_json(silent=True) or {}
    items_in = data.get("items") or []
    if not items_in:
        return jsonify({"error": "Cart is empty"}), 400

    conn = get_conn()
    cur = conn.cursor()

    try:
        # ---- Resolve products + FIFO pick + line maths ----
        sale_items = []
        all_picks = []
        any_negative = False

        for ix, raw in enumerate(items_in):
            code = raw.get("product_code")
            qty  = int(raw.get("qty") or 0)
            if not code or qty == 0:
                return jsonify({"error": f"Invalid item at index {ix}"}), 400

            cur.execute("SELECT * FROM products WHERE product_code = ?", (code,))
            prod = cur.fetchone()
            if not prod:
                return jsonify({"error": f"Product {code} not found"}), 404
            prod = dict(prod)
            is_return = bool(raw.get("is_return"))

            # ---- FIFO (only for normal sales — returns restock instead) ----
            if not is_return:
                try:
                    picks = fifo_pick(cur, prod["id"], qty)
                except InsufficientStockError as e:
                    return jsonify({"error": str(e), "product": prod["product_name"]}), 409
                eff_cp = weighted_cp(picks)
            else:
                # For returns: use last_cost as CP, picks empty → restock by qty later
                picks = []
                eff_cp = float(prod["last_cost"] or 0.0)

            sp = float(raw.get("rate") if raw.get("rate") is not None else prod["sale_price"])
            ud = float(raw.get("u_discount") or 0.0)
            calc = compute_line({"cp": eff_cp, "sp": sp, "qty": qty, "ud": ud})

            if is_return:
                # Returns subtract from totals
                calc["total"]      = -abs(calc["total"])
                calc["margin"]     = -calc["margin"]
                calc["td"]         = -abs(calc["td"])

            if calc["negative_margin"] and not is_return:
                any_negative = True

            sale_items.append((prod, calc, picks, is_return))
            if not is_return:
                all_picks.extend(picks)

        # ---- Negative-margin gate ----
        if any_negative and not data.get("force_negative_margin"):
            offending = [
                {"product_code": p["product_code"],
                 "product_name": p["product_name"],
                 "margin": c["margin"],
                 "margin_pct": c["margin_pct"]}
                for (p, c, _, ret) in sale_items if c["negative_margin"] and not ret
            ]
            return jsonify({
                "negative_margin": True,
                "message": "Margin is negative. Do you want to continue?",
                "items": offending,
            }), 422

        # ---- Receipt totals ----
        totals = receipt_totals(
            [c for (_, c, _, _) in sale_items],
            receipt_disc = float(data.get("receipt_disc") or 0.0),
            adjustment   = float(data.get("adjustment")   or 0.0),
            sales_tax    = float(data.get("sales_tax")    or 0.0),
        )

        # ---- Customer (lookup or create walk-in) ----
        customer_id = None
        cname = (data.get("customer_name") or "").strip()
        if cname and cname.lower() != "walk-in customer":
            cur.execute("SELECT id FROM customers WHERE name = ?", (cname,))
            row = cur.fetchone()
            if row:
                customer_id = row["id"]
            else:
                cur.execute(
                    "INSERT INTO customers (name, phone) VALUES (?, ?)",
                    (cname, data.get("phone", "")),
                )
                customer_id = cur.lastrowid

        # ---- Insert sale row ----
        receipt_no = _next_receipt_no(cur)
        cash       = float(data.get("cash_received") or 0.0)
        change     = round(cash - totals["net_total"], 4) if cash else 0.0

        cur.execute(
            """INSERT INTO sales
               (receipt_no, customer_id, salesperson, sale_date,
                gross_total, total_discount, receipt_disc, adjustment,
                sales_tax, net_total, cash_received, change_returned,
                payment_mode, comments, margin_total)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                receipt_no, customer_id, data.get("salesperson", "Admin"),
                datetime.now(),
                totals["gross_total"], totals["total_discount"],
                float(data.get("receipt_disc") or 0.0),
                float(data.get("adjustment")   or 0.0),
                float(data.get("sales_tax")    or 0.0),
                totals["net_total"], cash, change,
                data.get("payment_mode", "Cash"),
                data.get("comments", ""),
                totals["margin_total"],
            ),
        )
        sale_id = cur.lastrowid

        # ---- Insert items + batch links + consume stock ----
        for prod, calc, picks, is_return in sale_items:
            cur.execute(
                """INSERT INTO sale_items
                   (sale_id, product_id, product_code, product_name,
                    rate, qty, u_discount, discount,
                    cost_price, margin, margin_pct, total, is_return)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    sale_id, prod["id"], prod["product_code"], prod["product_name"],
                    calc["sp"], calc["qty"], calc["ud"], calc["td"],
                    calc["cp"], calc["margin"], calc["margin_pct"], calc["total"],
                    1 if is_return else 0,
                ),
            )
            sale_item_id = cur.lastrowid
            if is_return:
                # Restock the (positive) qty back to a single batch (most recent)
                cur.execute(
                    """SELECT id, cost_price FROM batches
                        WHERE product_id = ?
                        ORDER BY received_at DESC LIMIT 1""",
                    (prod["id"],),
                )
                b = cur.fetchone()
                if b:
                    cur.execute(
                        "UPDATE batches SET qty_remaining = qty_remaining + ? WHERE id = ?",
                        (abs(calc["qty"]), b["id"]),
                    )
                    cur.execute(
                        """INSERT INTO sale_item_batches
                           (sale_item_id, batch_id, qty, cost_price)
                           VALUES (?, ?, ?, ?)""",
                        (sale_item_id, b["id"], -abs(calc["qty"]), float(b["cost_price"])),
                    )
            else:
                consume_batches(cur, picks)
                for batch_id, take, cp in picks:
                    cur.execute(
                        """INSERT INTO sale_item_batches
                           (sale_item_id, batch_id, qty, cost_price)
                           VALUES (?, ?, ?, ?)""",
                        (sale_item_id, batch_id, take, cp),
                    )

        conn.commit()
        return jsonify({
            "ok": True,
            "receipt_no": receipt_no,
            "sale_id": sale_id,
            "totals": totals,
            "change": change,
        })

    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()


@pos_api.get("/sales")
def list_sales():
    limit = int(request.args.get("limit") or 50)
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """SELECT s.*, c.name AS customer_name_resolved
             FROM sales s LEFT JOIN customers c ON c.id = s.customer_id
            ORDER BY s.sale_date DESC LIMIT ?""",
        (limit,),
    )
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"sales": rows})


@pos_api.get("/sales/<receipt_no>")
def get_sale(receipt_no):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM sales WHERE receipt_no = ?", (receipt_no,))
    sale = _row(cur.fetchone())
    if not sale:
        conn.close()
        return jsonify({"error": "Sale not found"}), 404
    cur.execute("SELECT * FROM sale_items WHERE sale_id = ?", (sale["id"],))
    items = _rows(cur.fetchall())
    conn.close()
    sale["items"] = items
    return jsonify(sale)


@pos_api.post("/sales/<receipt_no>/return")
def return_sale(receipt_no):
    """
    Body: {"items": [{"sale_item_id": X, "qty": N}]}
    Creates a NEGATIVE sale receipt and restocks via the original FIFO links.
    """
    body = request.get_json(silent=True) or {}
    return_lines = body.get("items") or []
    if not return_lines:
        return jsonify({"error": "No items to return"}), 400

    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute("SELECT * FROM sales WHERE receipt_no = ?", (receipt_no,))
        orig = cur.fetchone()
        if not orig:
            return jsonify({"error": "Original sale not found"}), 404
        orig = dict(orig)

        new_lines = []
        total_amount = 0.0
        for r in return_lines:
            cur.execute("SELECT * FROM sale_items WHERE id = ?", (r["sale_item_id"],))
            si = cur.fetchone()
            if not si:
                continue
            si = dict(si)
            qty_ret = int(r.get("qty") or 0)
            if qty_ret <= 0 or qty_ret > si["qty"]:
                continue
            # Refund per unit at original effective sale price
            unit_total = si["total"] / si["qty"] if si["qty"] else 0
            line_total = round(unit_total * qty_ret, 4)
            total_amount += line_total

            # Restock proportionally to original batch links
            cur.execute(
                "SELECT * FROM sale_item_batches WHERE sale_item_id = ?",
                (si["id"],),
            )
            links = _rows(cur.fetchall())
            remaining = qty_ret
            picks_back = []
            for link in links:
                if remaining <= 0:
                    break
                give_back = min(int(link["qty"]), remaining)
                picks_back.append((int(link["batch_id"]), give_back, float(link["cost_price"])))
                remaining -= give_back
            if remaining > 0 and links:
                # Anything else give back to first link's batch
                picks_back.append((int(links[0]["batch_id"]), remaining, float(links[0]["cost_price"])))
            restock(cur, picks_back)

            new_lines.append({
                "product_id": si["product_id"],
                "product_code": si["product_code"],
                "product_name": si["product_name"],
                "qty": qty_ret,
                "rate": si["rate"],
                "u_discount": si["u_discount"],
                "discount": -abs(si["u_discount"] * qty_ret),
                "cost_price": si["cost_price"],
                "margin": -((si["rate"] - si["u_discount"] - si["cost_price"]) * qty_ret),
                "margin_pct": si["margin_pct"],
                "total": -abs(line_total),
                "picks": picks_back,
            })

        if not new_lines:
            return jsonify({"error": "No valid return lines"}), 400

        receipt_no_ret = _next_receipt_no(cur) + "-RET"
        cur.execute(
            """INSERT INTO sales
               (receipt_no, customer_id, salesperson, sale_date,
                gross_total, total_discount, net_total, payment_mode, comments)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (receipt_no_ret, orig["customer_id"], orig["salesperson"],
             datetime.now(),
             -abs(total_amount), 0, -abs(total_amount),
             "Return", f"Return against {receipt_no}"),
        )
        sale_id = cur.lastrowid
        for ln in new_lines:
            cur.execute(
                """INSERT INTO sale_items
                   (sale_id, product_id, product_code, product_name,
                    rate, qty, u_discount, discount,
                    cost_price, margin, margin_pct, total, is_return)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)""",
                (sale_id, ln["product_id"], ln["product_code"], ln["product_name"],
                 ln["rate"], ln["qty"], ln["u_discount"], ln["discount"],
                 ln["cost_price"], ln["margin"], ln["margin_pct"], ln["total"]),
            )
            sale_item_id = cur.lastrowid
            for batch_id, qty, cp in ln["picks"]:
                cur.execute(
                    """INSERT INTO sale_item_batches
                       (sale_item_id, batch_id, qty, cost_price)
                       VALUES (?, ?, ?, ?)""",
                    (sale_item_id, batch_id, -qty, cp),
                )

        conn.commit()
        return jsonify({"ok": True, "receipt_no": receipt_no_ret,
                        "refund_total": round(total_amount, 4)})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()


# ======================================================================
# PURCHASE / GRN
# ======================================================================
@pos_api.post("/purchase")
def create_purchase():
    """
    Body:
    {
      "supplier_name": "ABC Pharma",
      "invoice_no": "290", "bill_no": "...", "purchase_date": "...",
      "due_date": "...", "bill_date": "...",
      "purchase_tax": 0, "loading_expense": 0, "freight_expense": 0,
      "other_expense": 0, "advance_tax": 0, "adjustment": 0,
      "payment_mode": "Credit",
      "comments": "",
      "items": [
        { "product_code": "MED001", "product_name": "Panadol 500mg",
          "unit": "Tab", "pack_size": 10,
          "cost_price": 120, "sale_price": 150, "margin_pct": 25,
          "qty": 100, "batch_no": "B-01", "expiry_date": "2027-12-31",
          "comment": "" }
      ]
    }
    """
    data = request.get_json(silent=True) or {}
    items_in = data.get("items") or []
    if not items_in:
        return jsonify({"error": "No items"}), 400

    conn = get_conn()
    cur = conn.cursor()
    try:
        # Resolve / create supplier
        sup_name = (data.get("supplier_name") or "").strip()
        sup_id = None
        if sup_name:
            cur.execute("SELECT id FROM suppliers WHERE name = ?", (sup_name,))
            row = cur.fetchone()
            if row:
                sup_id = row["id"]
            else:
                cur.execute("INSERT INTO suppliers (name) VALUES (?)", (sup_name,))
                sup_id = cur.lastrowid

        grn_no = _next_grn_no(cur)
        line_totals = []

        cur.execute(
            """INSERT INTO purchases
               (grn_no, supplier_id, supplier_name, invoice_no, bill_no,
                purchase_date, due_date, bill_date,
                purchase_tax, loading_expense, freight_expense, other_expense,
                advance_tax, adjustment, gross_total, total_amount,
                payment_mode, comments)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)""",
            (
                grn_no, sup_id, sup_name,
                data.get("invoice_no", ""), data.get("bill_no", ""),
                data.get("purchase_date", ""), data.get("due_date", ""),
                data.get("bill_date", ""),
                float(data.get("purchase_tax")    or 0.0),
                float(data.get("loading_expense") or 0.0),
                float(data.get("freight_expense") or 0.0),
                float(data.get("other_expense")   or 0.0),
                float(data.get("advance_tax")     or 0.0),
                float(data.get("adjustment")      or 0.0),
                data.get("payment_mode", "Credit"),
                data.get("comments", ""),
            ),
        )
        purchase_id = cur.lastrowid

        for raw in items_in:
            code = raw.get("product_code")
            name = raw.get("product_name") or code
            cp   = float(raw.get("cost_price") or 0.0)
            qty  = int(raw.get("qty") or 0)
            sp   = float(raw.get("sale_price") or 0.0)
            mpct = float(raw.get("margin_pct") or 0.0)
            if sp <= 0 and mpct > 0:
                sp = derive_sp(cp, mpct)
            if qty <= 0 or cp <= 0 or not code:
                continue

            # Find or create product
            cur.execute("SELECT * FROM products WHERE product_code = ?", (code,))
            prod = cur.fetchone()
            if not prod:
                cur.execute(
                    """INSERT INTO products
                       (product_code, product_name, unit, pack_size, sale_price, last_cost)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (code, name, raw.get("unit", "Tab"),
                     int(raw.get("pack_size") or 1), sp, cp),
                )
                product_id = cur.lastrowid
            else:
                product_id = prod["id"]
                cur.execute(
                    "UPDATE products SET sale_price = ?, last_cost = ? WHERE id = ?",
                    (sp, cp, product_id),
                )

            # Create batch (FIFO)
            cur.execute(
                """INSERT INTO batches
                   (product_id, batch_no, expiry_date, cost_price, sale_price,
                    qty_received, qty_remaining, purchase_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (product_id, raw.get("batch_no", ""), raw.get("expiry_date", ""),
                 cp, sp, qty, qty, purchase_id),
            )

            line_total = round(cp * qty, 4)
            cur.execute(
                """INSERT INTO purchase_items
                   (purchase_id, product_id, product_code, product_name, unit, pack_size,
                    cost_price, sale_price, margin_pct, qty, batch_no, expiry_date,
                    total, comment)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (purchase_id, product_id, code, name,
                 raw.get("unit", "Tab"), int(raw.get("pack_size") or 1),
                 cp, sp, mpct, qty, raw.get("batch_no", ""), raw.get("expiry_date", ""),
                 line_total, raw.get("comment", "")),
            )
            line_totals.append(line_total)

        gross = round(sum(line_totals), 4)
        total_amount = purchase_total_cost(
            gross, 1,
            purchase_tax = float(data.get("purchase_tax")    or 0.0),
            loading      = float(data.get("loading_expense") or 0.0),
            freight      = float(data.get("freight_expense") or 0.0),
            other        = float(data.get("other_expense")   or 0.0),
        )
        cur.execute(
            "UPDATE purchases SET gross_total = ?, total_amount = ? WHERE id = ?",
            (gross, total_amount, purchase_id),
        )
        conn.commit()
        return jsonify({"ok": True, "grn_no": grn_no, "purchase_id": purchase_id,
                        "gross_total": gross, "total_amount": total_amount})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()


@pos_api.get("/purchase")
def list_purchase():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM purchases ORDER BY created_at DESC LIMIT 100")
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"purchases": rows})


@pos_api.get("/purchase/<grn_no>")
def get_purchase(grn_no):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM purchases WHERE grn_no = ?", (grn_no,))
    p = _row(cur.fetchone())
    if not p:
        conn.close()
        return jsonify({"error": "GRN not found"}), 404
    cur.execute("SELECT * FROM purchase_items WHERE purchase_id = ?", (p["id"],))
    p["items"] = _rows(cur.fetchall())
    conn.close()
    return jsonify(p)


# ======================================================================
# CUSTOMERS / SUPPLIERS
# ======================================================================
@pos_api.get("/customers")
def list_customers():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM customers ORDER BY name LIMIT 500")
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"customers": rows})


@pos_api.post("/customers")
def create_customer():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Name required"}), 400
    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO customers (name, phone, address, credit_limit) VALUES (?, ?, ?, ?)",
            (name, data.get("phone", ""), data.get("address", ""),
             float(data.get("credit_limit") or 0)),
        )
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        conn.close()


@pos_api.get("/suppliers")
def list_suppliers():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM suppliers ORDER BY name")
    rows = _rows(cur.fetchall())
    conn.close()
    return jsonify({"suppliers": rows})


@pos_api.post("/suppliers")
def create_supplier():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Name required"}), 400
    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO suppliers (name, phone, address) VALUES (?, ?, ?)",
            (name, data.get("phone", ""), data.get("address", "")),
        )
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        conn.close()


# ======================================================================
# CALCULATION PREVIEW
# ======================================================================
@pos_api.post("/calc/line")
def calc_line():
    data = request.get_json(silent=True) or {}
    return jsonify(compute_line(data))


@pos_api.post("/calc/cart")
def calc_cart():
    data = request.get_json(silent=True) or {}
    lines = [compute_line(it) for it in (data.get("items") or [])]
    totals = receipt_totals(
        lines,
        receipt_disc = float(data.get("receipt_disc") or 0.0),
        adjustment   = float(data.get("adjustment")   or 0.0),
        sales_tax    = float(data.get("sales_tax")    or 0.0),
    )
    return jsonify({"lines": lines, **totals})
