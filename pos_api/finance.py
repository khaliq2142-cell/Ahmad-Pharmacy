"""
pos_api/finance.py — Pharmacy financial engine
==============================================
ALL formulas are exactly per spec:

    SP        = CP + (CP * margin% / 100)
    FINAL_SP  = SP - UD                       (UD is per-unit absolute discount)
    TD        = UD * QTY
    TOTAL     = FINAL_SP * QTY
    MARGIN    = (FINAL_SP - CP) * QTY
    MARGIN%   = ((FINAL_SP - CP) / CP) * 100
"""
from typing import TypedDict


class LineInput(TypedDict, total=False):
    cp: float            # cost price per unit
    sp: float            # selling price per unit (before discount)
    qty: int
    ud: float            # per-unit DISCOUNT amount (absolute, not %)
    ud_pct: float        # OR per-unit DISCOUNT as %  (used if ud not provided)
    margin_pct: float    # used to derive SP from CP if SP not given


class LineCompute(TypedDict):
    cp: float
    sp: float
    final_sp: float
    qty: int
    ud: float
    td: float
    total: float
    margin: float
    margin_pct: float
    negative_margin: bool


def derive_sp(cp: float, margin_pct: float) -> float:
    """SP = CP + (CP * margin% / 100)"""
    if cp <= 0:
        return 0.0
    return round(cp + (cp * margin_pct / 100.0), 4)


def compute_line(inp: LineInput) -> LineCompute:
    cp = float(inp.get("cp") or 0.0)
    sp = float(inp.get("sp") or 0.0)
    qty = int(inp.get("qty") or 0)

    # Derive SP from margin% if not provided
    if sp <= 0 and inp.get("margin_pct") is not None and cp > 0:
        sp = derive_sp(cp, float(inp["margin_pct"]))

    # UD (per-unit absolute discount). If only ud_pct given, convert.
    ud = float(inp.get("ud") or 0.0)
    if ud <= 0 and inp.get("ud_pct"):
        ud = round(sp * float(inp["ud_pct"]) / 100.0, 4)

    final_sp = round(sp - ud, 4)
    td = round(ud * qty, 4)
    total = round(final_sp * qty, 4)
    margin = round((final_sp - cp) * qty, 4)
    margin_pct = round(((final_sp - cp) / cp) * 100.0, 4) if cp > 0 else 0.0

    return LineCompute(
        cp=cp,
        sp=sp,
        final_sp=final_sp,
        qty=qty,
        ud=ud,
        td=td,
        total=total,
        margin=margin,
        margin_pct=margin_pct,
        negative_margin=margin < 0,
    )


# ---------- Receipt-level calculation ----------
def receipt_totals(lines, *, receipt_disc=0.0, adjustment=0.0, sales_tax=0.0):
    """
    Aggregate totals for an entire cart:
        gross_total     = Σ total
        total_discount  = Σ td
        net_gross       = gross_total − receipt_disc
        net_total       = net_gross + adjustment + sales_tax
        margin_total    = Σ margin
    """
    gross = round(sum(l["total"] for l in lines), 4)
    disc = round(sum(l["td"] for l in lines), 4)
    margin = round(sum(l["margin"] for l in lines), 4)
    net_gross = round(gross - float(receipt_disc or 0.0), 4)
    net_total = round(net_gross + float(adjustment or 0.0) + float(sales_tax or 0.0), 4)
    return {
        "gross_total": gross,
        "total_discount": disc,
        "net_gross": net_gross,
        "net_total": net_total,
        "margin_total": margin,
    }


# ---------- GRN purchase line ----------
def purchase_total_cost(cp: float, qty: int, *,
                        purchase_tax: float = 0.0,
                        loading: float = 0.0,
                        freight: float = 0.0,
                        other: float = 0.0) -> float:
    """
    TOTAL_COST = (cp * qty) + tax + expenses
    Tax/expense values are absolute totals at line level.
    """
    return round((cp * qty) + purchase_tax + loading + freight + other, 4)


def effective_unit_cost(cp: float, qty: int, *,
                        purchase_tax: float = 0.0,
                        loading: float = 0.0,
                        freight: float = 0.0,
                        other: float = 0.0) -> float:
    """Distribute landed expenses over qty to get effective per-unit CP."""
    if qty <= 0:
        return cp
    extras = (purchase_tax + loading + freight + other) / qty
    return round(cp + extras, 4)
