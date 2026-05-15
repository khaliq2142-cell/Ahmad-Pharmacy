"""
utils/helpers.py - General helper utilities
============================================
Reusable functions used across multiple modules.
"""
from datetime import datetime


def format_currency(value: float, symbol: str = 'Rs. ') -> str:
    """Format a number as a readable currency string."""
    return f"{symbol}{value:,.2f}"


def safe_float(value, default: float = 0.0) -> float:
    """Convert a value to float safely, returning default on failure."""
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def safe_int(value, default: int = 0) -> int:
    """Convert a value to int safely, returning default on failure."""
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def paginate(total: int, per_page: int, page: int) -> dict:
    """
    Return pagination metadata.

    Returns:
        {
            'total':       total record count,
            'per_page':    records per page,
            'page':        current page (1-indexed),
            'total_pages': total number of pages,
            'offset':      SQL OFFSET value,
        }
    """
    import math
    total_pages = math.ceil(total / per_page) if total else 1
    return {
        'total':       total,
        'per_page':    per_page,
        'page':        page,
        'total_pages': total_pages,
        'offset':      (page - 1) * per_page,
    }


def today_str(fmt: str = '%Y-%m-%d') -> str:
    """Return today's date as a formatted string."""
    return datetime.now().strftime(fmt)
