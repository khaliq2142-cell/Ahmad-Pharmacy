"""
print_routes.py - Direct Thermal Printer Routes
=================================================
Sends raw text to the default Windows printer (thermal receipt printer).
No browser print dialog needed.
"""
from flask import Blueprint, request, jsonify
import subprocess
import tempfile
import os

print_bp = Blueprint('print_bp', __name__)


def format_receipt(data: dict) -> str:
    """Format receipt data into plain text for 58mm/80mm thermal printer."""
    items = data.get('items', [])
    w = 42  # characters per line for 80mm printer

    lines = []
    lines.append('AHMAD WELLNESS PHARMACY'.center(w))
    lines.append('Shop # 48 Main Dubai Town 7-KM'.center(w))
    lines.append('Raiwind Road Lahore'.center(w))
    lines.append('Contact 03007484616, 03088064649'.center(w))
    lines.append('')

    pos_str = 'Pos: 01'
    mop_str = f"Mop : {data.get('paymentMode', 'Cash Sales')}"
    lines.append(f'{pos_str}{mop_str.rjust(w - len(pos_str))}')
    lines.append('')

    lines.append(f"Receipt #: {data.get('receiptNo', '')}")
    lines.append(f"Date: {data.get('saleDate', '')}")
    lines.append('-' * w)

    # Table header
    lines.append(f"{'Sr.':<4}{'Product':<18}{'Price':>7}{'Qty':>5}{'Total':>8}")
    lines.append('-' * w)

    total_qty = 0
    for idx, item in enumerate(items):
        sr = str(idx + 1)
        name = item.get('productName', '')[:18]
        rate = f"{item.get('rate', 0):.2f}"
        qty = str(item.get('qty', 0))
        total = f"{item.get('total', 0):.2f}"
        total_qty += item.get('qty', 0)
        lines.append(f"{sr:<4}{name:<18}{rate:>7}{qty:>5}{total:>8}")

    lines.append('-' * w)
    gross = f"{data.get('netTotal', 0):.2f}"
    lines.append(f"{'Gross Total:':>30}{str(total_qty):>5}{gross:>7}")
    lines.append('-' * w)
    lines.append('')
    net = f"{data.get('netTotal', 0):.2f}"
    lines.append(f"{'Net Total:':>28}  {net:>12}")
    lines.append('')
    lines.append('-' * w)
    lines.append("1.Fridge items and medical")
    lines.append("  electronic equipment's are")
    lines.append("  not returnable.")
    lines.append("2.Without invoice items are")
    lines.append("  not returnable.")
    lines.append("3.Ophthalmic drops are not")
    lines.append("  returnable.")
    lines.append('')
    lines.append('Thank you for your visit'.center(w))
    lines.append('Ahmad Pharmacy POS System'.center(w))
    lines.append('')
    lines.append('')  # Extra space for paper cut

    return '\n'.join(lines)


@print_bp.route('/api/print-receipt', methods=['POST'])
def print_receipt():
    """
    Receive receipt data as JSON and print directly to the default printer.
    No browser print dialog opens - completely silent printing.
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'No data provided'}), 400

        receipt_text = format_receipt(data)

        # Write receipt to a temp file
        tmp = tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8')
        tmp.write(receipt_text)
        tmp.close()

        # Print using Windows notepad /p (silent print to default printer)
        # Alternative: use win32print if pywin32 is installed
        try:
            import win32print
            import win32api

            printer_name = win32print.GetDefaultPrinter()
            win32api.ShellExecute(0, "print", tmp.name, None, ".", 0)
        except ImportError:
            # Fallback: use Windows print command
            os.startfile(tmp.name, "print")

        # Clean up temp file after a delay (let the print spooler grab it)
        import threading
        def cleanup():
            import time
            time.sleep(10)
            try:
                os.unlink(tmp.name)
            except:
                pass
        threading.Thread(target=cleanup, daemon=True).start()

        return jsonify({'success': True, 'message': f'Receipt #{data.get("receiptNo", "")} sent to printer'})

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
