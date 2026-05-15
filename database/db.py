"""
database/db.py - Database Connection Manager
=============================================
Provides a centralised function to get a MySQL connection
using credentials defined in config.py.
"""
import mysql.connector
from mysql.connector import pooling
from config import ActiveConfig

# Create a connection pool globally
db_pool = None

def init_db_pool():
    global db_pool
    if db_pool is None:
        db_pool = mysql.connector.pooling.MySQLConnectionPool(
            pool_name="ahmad_pool",
            pool_size=10,
            pool_reset_session=True,
            host=ActiveConfig.DB_HOST,
            user=ActiveConfig.DB_USER,
            password=ActiveConfig.DB_PASSWORD,
            database=ActiveConfig.DB_NAME,
            port=ActiveConfig.DB_PORT
        )

def get_db_connection():
    """
    Open and return a new MySQL connection from the pool.
    Always close the connection in a finally block after use.
    """
    global db_pool
    if db_pool is None:
        init_db_pool()
    return db_pool.get_connection()


# Backward-compatibility alias used in older route code
def get_db():
    return get_db_connection()
