"""
database/models.py - Database Initialisation & Schema
======================================================
Contains CREATE TABLE statements and optional seed data.
Call init_db() once when you first set up the application.
"""
from database.db import get_db_connection
from utils.security import hash_password

def init_db():
    """
    Create all required tables (if they don't already exist)
    and seed the default admin user.
    """
    conn = get_db_connection()
    cursor = conn.cursor()

    # ------------------------------------------------------------------
    # Users
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id       INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(100) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            role     VARCHAR(50) NOT NULL DEFAULT 'salesman'
        )
    """)

    # ------------------------------------------------------------------
    # Core lookup tables
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS companies (
            id   INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) UNIQUE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS types (
            id   INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) UNIQUE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS packagings (
            id   INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) UNIQUE
        )
    """)

    # ------------------------------------------------------------------
    # Medicines / Inventory
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS medicines (
            id                  INT AUTO_INCREMENT PRIMARY KEY,
            name                VARCHAR(255) UNIQUE,
            formula             VARCHAR(255),
            company_id          INT,
            type_id             INT,
            packaging_type      VARCHAR(100),
            batch_no            VARCHAR(100),
            expiry_date         DATE,
            quantity            INT            DEFAULT 0,
            bonus_qty           INT            DEFAULT 0,
            price               DECIMAL(10,2),
            purchase_price_box  DECIMAL(10,2),
            rack_no             VARCHAR(50),
            supplier            VARCHAR(255),
            image               VARCHAR(255),
            discount            DECIMAL(5,2)   DEFAULT 0,
            category            VARCHAR(100)   DEFAULT 'General',
            updated_at          TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
                                               ON UPDATE CURRENT_TIMESTAMP
        )
    """)

    # ------------------------------------------------------------------
    # Medicine Batches
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS medicine_batches (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            medicine_id INT NOT NULL,
            batch_no    VARCHAR(100),
            expiry_date DATE,
            quantity    INT DEFAULT 0,
            cost_price  DECIMAL(10,2),
            FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
        )
    """)

    # ------------------------------------------------------------------
    # Sales
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id         INT AUTO_INCREMENT PRIMARY KEY,
            name       VARCHAR(255),
            phone      VARCHAR(50) UNIQUE,
            address    TEXT,
            email      VARCHAR(100),
            balance    DECIMAL(10,2) DEFAULT 0,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sales (
            id             INT AUTO_INCREMENT PRIMARY KEY,
            customer_name  VARCHAR(255),
            phone          VARCHAR(50),
            total_amount   DECIMAL(10,2),
            discount       DECIMAL(10,2)  DEFAULT 0,
            profit         DECIMAL(10,2)  DEFAULT 0,
            payment_method VARCHAR(50),
            gst_percent    DECIMAL(5,2)   DEFAULT 0,
            amount_paid    DECIMAL(10,2)  DEFAULT 0,
            balance        DECIMAL(10,2)  DEFAULT 0,
            sale_date      DATETIME,
            customer_id    INT,
            FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sale_items (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            sale_id     INT,
            medicine_id INT,
            quantity    INT,
            price       DECIMAL(10,2),
            discount    DECIMAL(5,2),
            FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
            FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT
        )
    """)

    # ------------------------------------------------------------------
    # Purchases
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS purchases (
            id            INT AUTO_INCREMENT PRIMARY KEY,
            supplier      VARCHAR(255),
            medicine_name VARCHAR(255),
            batch_no      VARCHAR(100),
            quantity      INT,
            cost_price    DECIMAL(10,2),
            date          DATETIME
        )
    """)

    # ------------------------------------------------------------------
    # Suppliers
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS suppliers (
            id             INT AUTO_INCREMENT PRIMARY KEY,
            company_name   VARCHAR(255),
            contact_person VARCHAR(255),
            phone          VARCHAR(50),
            address        TEXT
        )
    """)

    # ------------------------------------------------------------------
    # Expenses
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS expenses (
            id       INT AUTO_INCREMENT PRIMARY KEY,
            title    VARCHAR(255),
            amount   DECIMAL(10,2),
            category VARCHAR(100),
            date     DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # ------------------------------------------------------------------
    # Returns
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS returns (
            id            INT AUTO_INCREMENT PRIMARY KEY,
            sale_id       INT NULL,
            medicine_name VARCHAR(255),
            quantity      INT,
            reason        TEXT,
            return_type   VARCHAR(50),
            return_date   DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL
        )
    """)

    # ------------------------------------------------------------------
    # Audit Logs
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id            INT AUTO_INCREMENT PRIMARY KEY,
            medicine_name VARCHAR(255),
            system_qty    INT,
            physical_qty  INT,
            diff          INT,
            operator      VARCHAR(100),
            remarks       TEXT,
            audit_date    DATETIME
        )
    """)

    # ------------------------------------------------------------------
    # Held Sales (New for Hold/Resume)
    # ------------------------------------------------------------------
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS held_sales (
            id             INT AUTO_INCREMENT PRIMARY KEY,
            customer_name  VARCHAR(255),
            phone          VARCHAR(50),
            total_amount   DECIMAL(10,2),
            discount       DECIMAL(10,2) DEFAULT 0,
            gst_percent    DECIMAL(5,2)  DEFAULT 0,
            held_date      DATETIME      DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS held_sale_items (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            held_id     INT,
            medicine_id INT,
            quantity    INT,
            price       DECIMAL(10,2),
            discount    DECIMAL(5,2),
            FOREIGN KEY (held_id) REFERENCES held_sales(id) ON DELETE CASCADE
        )
    """)

    # Seed default admin (securely hashed)
    cursor.execute("SELECT id FROM users WHERE username = %s", ('admin',))
    if not cursor.fetchone():
        hashed_pw = hash_password('admin123')
        cursor.execute(
            "INSERT INTO users (username, password, role) VALUES (%s, %s, %s)",
            ('admin', hashed_pw, 'admin')
        )

    conn.commit()
    conn.close()
    print("[DB] All tables initialised successfully.")
