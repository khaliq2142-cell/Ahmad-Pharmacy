"""
pos_api/db.py — SQLite connection + schema initialisation
==========================================================
Self-contained module so the POS works WITHOUT MySQL.
Stores DB at  <project>/pos.sqlite
"""
import os
import sqlite3
from contextlib import contextmanager

# DB lives next to project root
_BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(_BASE, "pos.sqlite")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, detect_types=sqlite3.PARSE_DECLTYPES)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def db_cursor(commit: bool = False):
    conn = get_conn()
    try:
        cur = conn.cursor()
        yield cur
        if commit:
            conn.commit()
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Schema
# ----------------------------------------------------------------------
SCHEMA = [
    # ---------- USERS ----------
    """
    CREATE TABLE IF NOT EXISTS users (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        username  TEXT UNIQUE NOT NULL,
        password  TEXT NOT NULL,
        role      TEXT NOT NULL DEFAULT 'salesman',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    # ---------- CUSTOMERS ----------
    """
    CREATE TABLE IF NOT EXISTS customers (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        name      TEXT NOT NULL,
        phone     TEXT UNIQUE,
        address   TEXT,
        balance   REAL DEFAULT 0,
        credit_limit REAL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    # ---------- SUPPLIERS ----------
    """
    CREATE TABLE IF NOT EXISTS suppliers (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        name      TEXT UNIQUE NOT NULL,
        phone     TEXT,
        address   TEXT,
        balance   REAL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    # ---------- PRODUCTS (master) ----------
    """
    CREATE TABLE IF NOT EXISTS products (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        product_code  TEXT UNIQUE NOT NULL,
        product_name  TEXT NOT NULL,
        unit          TEXT DEFAULT 'Tab',
        pack_size     INTEGER DEFAULT 1,
        generic       TEXT DEFAULT '',
        manufacturer  TEXT DEFAULT '',
        tax_pct       REAL DEFAULT 0,
        sale_price    REAL DEFAULT 0,
        last_cost     REAL DEFAULT 0,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    # ---------- BATCHES (per product, FIFO) ----------
    """
    CREATE TABLE IF NOT EXISTS batches (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id    INTEGER NOT NULL,
        batch_no      TEXT,
        expiry_date   TEXT,
        cost_price    REAL NOT NULL,
        sale_price    REAL NOT NULL,
        qty_received  INTEGER NOT NULL,
        qty_remaining INTEGER NOT NULL,
        purchase_id   INTEGER,
        received_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id)  REFERENCES products(id)  ON DELETE CASCADE,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE SET NULL
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_batch_product ON batches(product_id, qty_remaining)",
    # ---------- SALES ----------
    """
    CREATE TABLE IF NOT EXISTS sales (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        receipt_no      TEXT UNIQUE NOT NULL,
        customer_id     INTEGER,
        salesperson     TEXT,
        sale_date       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        gross_total     REAL NOT NULL,
        total_discount  REAL DEFAULT 0,
        receipt_disc    REAL DEFAULT 0,
        adjustment      REAL DEFAULT 0,
        sales_tax       REAL DEFAULT 0,
        net_total       REAL NOT NULL,
        cash_received   REAL DEFAULT 0,
        change_returned REAL DEFAULT 0,
        payment_mode    TEXT DEFAULT 'Cash',
        comments        TEXT,
        margin_total    REAL DEFAULT 0,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS sale_items (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id       INTEGER NOT NULL,
        product_id    INTEGER NOT NULL,
        product_code  TEXT,
        product_name  TEXT,
        rate          REAL NOT NULL,        -- SP before discount
        qty           INTEGER NOT NULL,
        u_discount    REAL DEFAULT 0,       -- per-unit % discount
        discount      REAL DEFAULT 0,       -- TD (UD% of SP × QTY)
        cost_price    REAL DEFAULT 0,       -- effective CP (FIFO weighted)
        margin        REAL DEFAULT 0,
        margin_pct    REAL DEFAULT 0,
        total         REAL NOT NULL,
        is_return     INTEGER DEFAULT 0,
        FOREIGN KEY (sale_id)    REFERENCES sales(id)    ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS sale_item_batches (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_item_id INTEGER NOT NULL,
        batch_id     INTEGER NOT NULL,
        qty          INTEGER NOT NULL,
        cost_price   REAL NOT NULL,
        FOREIGN KEY (sale_item_id) REFERENCES sale_items(id) ON DELETE CASCADE,
        FOREIGN KEY (batch_id)     REFERENCES batches(id)    ON DELETE RESTRICT
    )
    """,
    # ---------- PURCHASES (GRN) ----------
    """
    CREATE TABLE IF NOT EXISTS purchases (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        grn_no            TEXT UNIQUE NOT NULL,
        supplier_id       INTEGER,
        supplier_name     TEXT,
        invoice_no        TEXT,
        bill_no           TEXT,
        purchase_date     TEXT,
        due_date          TEXT,
        bill_date         TEXT,
        purchase_tax      REAL DEFAULT 0,
        loading_expense   REAL DEFAULT 0,
        freight_expense   REAL DEFAULT 0,
        other_expense     REAL DEFAULT 0,
        advance_tax       REAL DEFAULT 0,
        adjustment        REAL DEFAULT 0,
        gross_total       REAL DEFAULT 0,
        total_amount      REAL DEFAULT 0,
        payment_mode      TEXT DEFAULT 'Credit',
        comments          TEXT,
        created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS purchase_items (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id   INTEGER NOT NULL,
        product_id    INTEGER NOT NULL,
        product_code  TEXT,
        product_name  TEXT,
        unit          TEXT,
        pack_size     INTEGER DEFAULT 1,
        cost_price    REAL NOT NULL,
        sale_price    REAL DEFAULT 0,
        margin_pct    REAL DEFAULT 0,
        qty           INTEGER NOT NULL,
        batch_no      TEXT,
        expiry_date   TEXT,
        total         REAL NOT NULL,
        comment       TEXT,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id)  REFERENCES products(id)  ON DELETE RESTRICT
    )
    """,
    # ---------- AUDIT ----------
    """
    CREATE TABLE IF NOT EXISTS audit_log (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        action      TEXT,
        entity      TEXT,
        entity_id   INTEGER,
        user        TEXT,
        details     TEXT,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
]


def init_db():
    """Create tables and seed sample data."""
    with db_cursor(commit=True) as cur:
        for stmt in SCHEMA:
            cur.execute(stmt)

        # Seed admin user (bcrypt-style hash placeholder)
        cur.execute("SELECT id FROM users WHERE username = ?", ("admin",))
        if not cur.fetchone():
            try:
                from utils.security import hash_password
                pw = hash_password("admin123")
            except Exception:
                pw = "admin123"  # fallback plain
            cur.execute(
                "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
                ("admin", pw, "admin"),
            )

        # Seed walk-in customer
        cur.execute("SELECT id FROM customers WHERE name = ?", ("Walk-in Customer",))
        if not cur.fetchone():
            cur.execute(
                "INSERT INTO customers (name, phone) VALUES (?, ?)",
                ("Walk-in Customer", ""),
            )

        # Seed sample products if none exist
        cur.execute("SELECT COUNT(*) as c FROM products")
        if cur.fetchone()["c"] == 0:
            samples = [
                ("MED001", "Panadol Extra 500mg", "Tab", 10, "Paracetamol", "GSK", 0, 150.00, 120.00),
                ("MED002", "Brufen 400mg",        "Tab", 10, "Ibuprofen",   "Abbott", 0, 200.00, 160.00),
                ("MED003", "Augmentin 625mg",     "Tab", 6,  "Co-Amoxiclav","GSK", 0, 850.00, 700.00),
                ("MED004", "Flagyl 400mg",        "Tab", 20, "Metronidazole","Sanofi", 0, 95.00, 70.00),
                ("MED005", "Disprin 300mg",       "Tab", 10, "Aspirin",     "Reckitt", 0, 45.00, 35.00),
                ("MED006", "Calpol 500mg Syrup",  "Btl", 1,  "Paracetamol", "GSK", 0, 120.00, 90.00),
                ("MED007", "Ventolin Inhaler",    "Inh", 1,  "Salbutamol",  "GSK", 0, 380.00, 310.00),
                ("MED008", "Risek 20mg",          "Cap", 14, "Omeprazole",  "Getz", 0, 165.00, 130.00),
                ("MED009", "Imodium 2mg",         "Cap", 10, "Loperamide",  "JNJ", 0, 220.00, 180.00),
                ("MED010", "Strepsils Lozenge",   "Box", 24, "Amylmetacresol","Reckitt", 0, 180.00, 140.00),
            ]
            cur.executemany(
                """INSERT INTO products
                   (product_code, product_name, unit, pack_size, generic, manufacturer,
                    tax_pct, sale_price, last_cost)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                samples,
            )

            # Seed initial batches for each
            cur.execute("SELECT id, sale_price, last_cost FROM products")
            for row in cur.fetchall():
                cur.execute(
                    """INSERT INTO batches
                       (product_id, batch_no, expiry_date, cost_price, sale_price,
                        qty_received, qty_remaining)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (row["id"], "B-INIT", "2027-12-31", row["last_cost"], row["sale_price"], 100, 100),
                )

        # Seed suppliers
        cur.execute("SELECT COUNT(*) as c FROM suppliers")
        if cur.fetchone()["c"] == 0:
            cur.executemany(
                "INSERT INTO suppliers (name, phone) VALUES (?, ?)",
                [
                    ("WAQAR MEDICINE COMPANY", "0300-1234567"),
                    ("ABC Pharma",              "0300-2345678"),
                    ("XYZ Distributors",        "0300-3456789"),
                ],
            )

    print(f"[POS-API] SQLite initialised: {DB_PATH}")
