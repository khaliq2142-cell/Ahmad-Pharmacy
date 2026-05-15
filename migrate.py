import mysql.connector
from config import ActiveConfig
from database.models import init_db

def migrate():
    print("Starting migration...")
    try:
        conn = mysql.connector.connect(
            host=ActiveConfig.DB_HOST,
            user=ActiveConfig.DB_USER,
            password=ActiveConfig.DB_PASSWORD,
            database=ActiveConfig.DB_NAME,
            port=ActiveConfig.DB_PORT
        )
        cursor = conn.cursor()
        
        # 1. Add balance to customers
        try:
            cursor.execute("ALTER TABLE customers ADD COLUMN balance DECIMAL(10,2) DEFAULT 0")
            print("Added 'balance' to 'customers'.")
        except Exception as e:
            print("customers.balance might already exist:", e)

        # 2. Add customer_id to sales if not exists
        try:
            cursor.execute("ALTER TABLE sales ADD COLUMN customer_id INT")
            cursor.execute("ALTER TABLE sales ADD FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL")
            print("Added 'customer_id' to 'sales'.")
        except Exception as e:
            print("sales.customer_id might already exist:", e)

        # 3. Add sale_id to returns
        try:
            cursor.execute("ALTER TABLE returns ADD COLUMN sale_id INT NULL")
            cursor.execute("ALTER TABLE returns ADD FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL")
            print("Added 'sale_id' to 'returns'.")
        except Exception as e:
            print("returns.sale_id might already exist:", e)

        # 4. Create medicine_batches table
        try:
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
            print("Created 'medicine_batches' table.")
        except Exception as e:
            print("Failed to create medicine_batches:", e)
            
        # 5. Populate medicine_batches from existing medicines
        try:
            cursor.execute("SELECT id, batch_no, expiry_date, quantity, purchase_price_box FROM medicines WHERE quantity > 0")
            medicines = cursor.fetchall()
            for med in medicines:
                # Check if batch exists
                cursor.execute("SELECT id FROM medicine_batches WHERE medicine_id = %s", (med[0],))
                if not cursor.fetchone():
                    cursor.execute("""
                        INSERT INTO medicine_batches (medicine_id, batch_no, expiry_date, quantity, cost_price)
                        VALUES (%s, %s, %s, %s, %s)
                    """, (med[0], med[1], med[2], med[3], med[4]))
            print("Populated legacy batches.")
        except Exception as e:
            print("Failed to populate batches:", e)
            
        conn.commit()
        print("Migration complete!")
    except Exception as e:
        print("Fatal Migration Error:", e)
    finally:
        if 'conn' in locals() and conn.is_connected():
            conn.close()

if __name__ == '__main__':
    migrate()
    init_db()
