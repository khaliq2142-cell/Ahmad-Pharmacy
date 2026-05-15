"""
pos_api/inventory.py — FIFO batch picker + stock validators
"""
from typing import List, Tuple


class InsufficientStockError(Exception):
    pass


def total_stock(cur, product_id: int) -> int:
    cur.execute(
        "SELECT COALESCE(SUM(qty_remaining),0) AS s FROM batches WHERE product_id = ?",
        (product_id,),
    )
    return int(cur.fetchone()["s"] or 0)


def fifo_pick(cur, product_id: int, qty_needed: int) -> List[Tuple[int, int, float]]:
    """
    Return [(batch_id, qty_taken, cost_price), ...] consuming oldest batches first.
    Raises InsufficientStockError if total stock is less than requested.
    Caller is responsible for committing.
    """
    if qty_needed <= 0:
        return []

    available = total_stock(cur, product_id)
    if available < qty_needed:
        raise InsufficientStockError(
            f"Insufficient stock: requested {qty_needed}, available {available}"
        )

    cur.execute(
        """SELECT id, qty_remaining, cost_price
             FROM batches
            WHERE product_id = ? AND qty_remaining > 0
            ORDER BY date(expiry_date) ASC, received_at ASC, id ASC""",
        (product_id,),
    )
    rows = cur.fetchall()

    picks: List[Tuple[int, int, float]] = []
    remaining = qty_needed
    for r in rows:
        if remaining <= 0:
            break
        take = min(int(r["qty_remaining"]), remaining)
        picks.append((int(r["id"]), take, float(r["cost_price"])))
        remaining -= take
    return picks


def consume_batches(cur, picks: List[Tuple[int, int, float]]):
    for batch_id, take, _cp in picks:
        cur.execute(
            "UPDATE batches SET qty_remaining = qty_remaining - ? WHERE id = ?",
            (take, batch_id),
        )


def restock(cur, picks: List[Tuple[int, int, float]]):
    """Reverse a consumption (used for sale returns / cancellations)."""
    for batch_id, take, _cp in picks:
        cur.execute(
            "UPDATE batches SET qty_remaining = qty_remaining + ? WHERE id = ?",
            (take, batch_id),
        )


def weighted_cp(picks: List[Tuple[int, int, float]]) -> float:
    """Weighted-average effective CP per unit across consumed batches."""
    total_qty = sum(p[1] for p in picks)
    if total_qty == 0:
        return 0.0
    total_cost = sum(p[1] * p[2] for p in picks)
    return round(total_cost / total_qty, 4)
