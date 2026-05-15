import sys
import os
# Add current directory to path for imports
sys.path.append(os.getcwd())

try:
    from database.db import get_db_connection
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create customers table
    print("Creating customers table...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id      INT AUTO_INCREMENT PRIMARY KEY,
            name    VARCHAR(255),
            phone   VARCHAR(50) UNIQUE,
            address TEXT,
            email   VARCHAR(100),
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    """)
    
    # Check columns in sales table
    print("Migrating sales table...")
    cursor.execute("DESCRIBE sales")
    columns = [row[0] if isinstance(row, (list, tuple)) else row['Field'] for row in cursor.fetchall()]
    
    if 'amount_paid' not in columns:
        print("Adding amount_paid column...")
        cursor.execute("ALTER TABLE sales ADD COLUMN amount_paid DECIMAL(10,2) DEFAULT 0")
        
    if 'balance' not in columns:
        print("Adding balance column...")
        cursor.execute("ALTER TABLE sales ADD COLUMN balance DECIMAL(10,2) DEFAULT 0")
        
    if 'customer_id' not in columns:
        print("Adding customer_id column...")
        cursor.execute("ALTER TABLE sales ADD COLUMN customer_id INT")
        
    conn.commit()
    print("Migration successful")
    conn.close()
except Exception as e:
    print(f"Migration error: {e}")
    sys.exit(1)
