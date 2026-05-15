"""
Standalone test runner for pos_api.
Run with:    python -m pos_api.test_pos
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from pos_api.db import init_db, DB_PATH, get_conn
from pos_api.finance import compute_line, receipt_totals, derive_sp, purchase_total_cost
from pos_api.inventory import fifo_pick, consume_batches, total_stock, InsufficientStockError


def banner(msg):
    print("\n" + "=" * 60)
    print(msg)
    print("=" * 60)


def test_finance_engine():
    banner("TEST 1 — Financial formulas")
    line = compute_line({"cp": 100.0, "sp": 150.0, "qty": 5, "ud": 5.0})
    assert line["sp"] == 150.0
    assert line["final_sp"] == 145.0
    assert line["td"] == 25.0
    assert line["total"] == 725.0
    assert line["margin"] == 225.0          # (145-100)*5
    assert round(line["margin_pct"], 2) == 45.0
    print("  compute_line OK", line)

    # SP from margin%
    sp = derive_sp(100, 25)
    assert sp == 125.0
    print("  derive_sp(100, 25%) =", sp)

    # Negative margin detection
    line_neg = compute_line({"cp": 200.0, "sp": 150.0, "qty": 1, "ud": 0})
    assert line_neg["negative_margin"] is True
    print("  negative_margin detected", line_neg["margin"], line_neg["margin_pct"])

    # Receipt totals
    lines = [
        compute_line({"cp": 50, "sp": 100, "qty": 2, "ud": 5}),
        compute_line({"cp": 80, "sp": 120, "qty": 1, "ud": 0}),
    ]
    t = receipt_totals(lines, receipt_disc=10, adjustment=0, sales_tax=20)
    assert t["gross_total"] == (95 * 2) + (120 * 1)  # 190 + 120 = 310
    assert t["net_total"]   == t["gross_total"] - 10 + 0 + 20
    print("  receipt_totals OK", t)


def test_purchase_total():
    banner("TEST 2 — Purchase landed cost")
    total = purchase_total_cost(100, 10, purchase_tax=50, loading=20, freight=30, other=0)
    assert total == (100 * 10) + 50 + 20 + 30   # 1100
    print("  purchase_total_cost(cp=100, qty=10, +100 extras) =", total)


def test_fifo():
    banner("TEST 3 — FIFO consumption")
    init_db()  # ensure schema + sample data
    conn = get_conn(); cur = conn.cursor()

    # Find first product
    cur.execute("SELECT * FROM products LIMIT 1")
    p = dict(cur.fetchone())
    pid = p["id"]
    print("  product:", p["product_code"], p["product_name"])

    initial = total_stock(cur, pid)
    print("  initial stock =", initial)

    # Add a NEW batch with EARLIER expiry → should be picked first
    cur.execute(
        """INSERT INTO batches
           (product_id, batch_no, expiry_date, cost_price, sale_price,
            qty_received, qty_remaining)
           VALUES (?, 'TEST-FIFO-EARLY', '2025-01-01', 100, 150, 10, 10)""",
        (pid,),
    )
    cur.execute(
        """INSERT INTO batches
           (product_id, batch_no, expiry_date, cost_price, sale_price,
            qty_received, qty_remaining)
           VALUES (?, 'TEST-FIFO-LATE', '2030-01-01', 110, 150, 10, 10)""",
        (pid,),
    )
    conn.commit()

    picks = fifo_pick(cur, pid, 12)
    print("  picks for qty=12:", picks)
    # Expect first 10 from EARLIEST expiry (cost 100), then 2 from late (110 or older init)
    assert picks[0][2] == 100.0, "FIFO should pick earliest-expiry first"
    consume_batches(cur, picks)
    conn.commit()

    after = total_stock(cur, pid)
    print("  remaining stock =", after)
    assert after == initial + 20 - 12

    # Insufficient stock
    try:
        fifo_pick(cur, pid, 99999)
        assert False, "should have raised"
    except InsufficientStockError as e:
        print("  Insufficient stock correctly blocked:", str(e))

    # Cleanup test batches
    cur.execute("DELETE FROM batches WHERE batch_no LIKE 'TEST-FIFO-%'")
    conn.commit()
    conn.close()


def main():
    print(f"DB path: {DB_PATH}")
    init_db()
    test_finance_engine()
    test_purchase_total()
    test_fifo()
    banner("ALL TESTS PASSED ✓")


if __name__ == "__main__":
    main()
