import React, { useState, useMemo, useEffect } from 'react';
import { Invoice, InvoiceItem } from '../types';

/* ──── Sample posted invoices ──── */
const SAMPLE_INVOICES: Invoice[] = [
  {
    receiptNo: 5032, customerName: 'Walk-in', salesperson: 'Admin',
    saleDate: '01-May-2026 09:19:42 AM', netTotal: 52.04, qty: 5, posCode: '01',
    items: [
      { productCode: 'MED001', productName: 'Panadol Extra 500mg', rate: 150, qty: 2, discount: 0, total: 300 },
      { productCode: 'MED006', productName: 'Disprin 300mg', rate: 45, qty: 3, discount: 0, total: 135 },
    ],
  },
  {
    receiptNo: 5031, customerName: '', salesperson: 'Admin',
    saleDate: '01-May-2026 09:12:04 AM', netTotal: 100.00, qty: 2, posCode: '01',
    items: [
      { productCode: 'MED005', productName: 'Risek 20mg', rate: 280, qty: 1, discount: 0, total: 280 },
      { productCode: 'MED010', productName: 'Entamizole DS', rate: 75, qty: 1, discount: 0, total: 75 },
    ],
  },
  {
    receiptNo: 5030, customerName: '', salesperson: 'Admin',
    saleDate: '01-May-2026 12:34:00 AM', netTotal: 66.79, qty: 1, posCode: '01',
    items: [
      { productCode: 'MED004', productName: 'Flagyl 400mg', rate: 95, qty: 1, discount: 0, total: 95 },
    ],
  },
  {
    receiptNo: 5029, customerName: 'Ahmed Khan', salesperson: 'Admin',
    saleDate: '30-Apr-2026 04:15:00 PM', netTotal: 850.00, qty: 1, posCode: '01',
    items: [
      { productCode: 'MED003', productName: 'Augmentin 625mg', rate: 850, qty: 1, discount: 0, total: 850 },
    ],
  },
  {
    receiptNo: 5028, customerName: '', salesperson: 'Admin',
    saleDate: '30-Apr-2026 02:30:00 PM', netTotal: 520.00, qty: 1, posCode: '01',
    items: [
      { productCode: 'MED020', productName: 'Ventolin Inhaler', rate: 520, qty: 1, discount: 0, total: 520 },
    ],
  },
  {
    receiptNo: 5027, customerName: 'Fatima Bibi', salesperson: 'Admin',
    saleDate: '30-Apr-2026 11:00:00 AM', netTotal: 325.00, qty: 3, posCode: '01',
    items: [
      { productCode: 'MED008', productName: 'Ponstan Forte 500mg', rate: 180, qty: 1, discount: 0, total: 180 },
      { productCode: 'MED013', productName: 'Rigix 10mg', rate: 135, qty: 1, discount: 0, total: 135 },
      { productCode: 'MED006', productName: 'Disprin 300mg', rate: 45, qty: 1, discount: 0, total: 45 },
    ],
  },
];

const cBg = '#d4e6f1';
const cBorder = '#8ab';
const cYellow = '#e8e466';

interface ReturnLine {
  checked: boolean;
  returnQty: number;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onLoadReceipt: (invoice: Invoice) => void;
  extraInvoices?: Invoice[];
  returnMode?: boolean;
  onReturnItems?: (items: { item: InvoiceItem; returnQty: number }[]) => void;
}

const SearchReceiptPopup: React.FC<Props> = ({ visible, onClose, onLoadReceipt, extraInvoices = [], returnMode = false, onReturnItems }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'invoice'>('all');
  const [productCode, setProductCode] = useState('');
  const [saleId, setSaleId] = useState('');
  const [fromDate, setFromDate] = useState('01-May-2026');
  const [toDate, setToDate] = useState('01-May-2026');
  const [rangeMin, setRangeMin] = useState('');
  const [rangeMax, setRangeMax] = useState('');
  const [customer, setCustomer] = useState('');
  const [allPos, setAllPos] = useState(false);
  const [offlineTill, setOfflineTill] = useState(false);
  const [titleSearch, setTitleSearch] = useState('');
  const [selectedRow, setSelectedRow] = useState<number>(-1);
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);
  const [returnLines, setReturnLines] = useState<ReturnLine[]>([]);

  useEffect(() => {
    if (detailInvoice) {
      setReturnLines(detailInvoice.items.map((item) => ({ checked: false, returnQty: item.qty })));
    }
  }, [detailInvoice]);

  const allInvoices = useMemo(() => [...extraInvoices, ...SAMPLE_INVOICES], [extraInvoices]);

  const filtered = useMemo(() => {
    return allInvoices.filter((inv) => {
      if (saleId && !String(inv.receiptNo).includes(saleId)) return false;
      if (customer && !inv.customerName.toLowerCase().includes(customer.toLowerCase())) return false;
      return true;
    });
  }, [allInvoices, saleId, customer]);

  const totalNet = filtered.reduce((s, i) => s + i.netTotal, 0);
  const totalQty = filtered.reduce((s, i) => s + i.qty, 0);

  if (!visible) return null;

  /* ──── Detail view when a receipt is opened ──── */
  if (detailInvoice) {
    const checkedCount = returnLines.filter((l) => l.checked).length;
    const returnTotal = detailInvoice.items.reduce((sum, item, idx) => {
      const line = returnLines[idx];
      if (!line?.checked) return sum;
      return sum + item.rate * (line.returnQty || 0);
    }, 0);

    return (
      <div className="fixed inset-0 z-[9999] flex flex-col" style={{ background: cBg }}>
        {/* Title bar */}
        <div className="flex items-center h-[24px] px-3 select-none"
          style={{ background: returnMode ? '#c0392b' : '#4a5568' }}>
          <span className="text-[11px] text-white font-semibold">
            {returnMode ? '↩ Return Items — ' : ''}Receipt # {detailInvoice.receiptNo} — Detail
          </span>
          <div className="flex-1" />
          <button onClick={() => setDetailInvoice(null)}
            className="w-[18px] h-[16px] flex items-center justify-center text-white hover:bg-red-700 rounded-sm text-[11px]">✕</button>
        </div>

        {/* Invoice info */}
        <div className="flex items-center gap-4 px-3 py-[4px] border-b text-[10px]" style={{ borderColor: cBorder }}>
          <span><b>Receipt #:</b> {detailInvoice.receiptNo}</span>
          <span><b>Customer:</b> {detailInvoice.customerName || 'Walk-in'}</span>
          <span><b>Salesperson:</b> {detailInvoice.salesperson}</span>
          <span><b>Date:</b> {detailInvoice.saleDate}</span>
          <span><b>Net Total:</b> {detailInvoice.netTotal.toFixed(2)}</span>
        </div>

        {returnMode && (
          <div className="px-3 py-[4px] bg-[#fde8e8] border-b border-red-300 text-[10px] text-red-700 font-semibold">
            ✓ Check the items you want to return. Change return qty if partial. Then click <b>Process Return</b>.
          </div>
        )}

        {/* Items table */}
        <div className="flex-1 overflow-auto px-3 py-2">
          <table className="w-full text-[10px] border-collapse">
            <thead>
              <tr style={{ background: '#1a1a1a', color: '#fff' }}>
                {returnMode && <th className="px-2 py-[3px] text-center border border-[#444] w-8">✓</th>}
                <th className="px-2 py-[3px] text-center border border-[#444] w-8">#</th>
                <th className="px-2 py-[3px] border border-[#444] w-24">Product Code</th>
                <th className="px-2 py-[3px] border border-[#444]">Product Name</th>
                <th className="px-2 py-[3px] text-right border border-[#444] w-16">Rate</th>
                <th className="px-2 py-[3px] text-center border border-[#444] w-12">Sold Qty</th>
                {returnMode && <th className="px-2 py-[3px] text-center border border-[#444] w-14">Return Qty</th>}
                <th className="px-2 py-[3px] text-right border border-[#444] w-20">Total</th>
              </tr>
            </thead>
            <tbody>
              {detailInvoice.items.map((item, idx) => {
                const line = returnLines[idx] || { checked: false, returnQty: item.qty };
                const isChecked = line.checked;
                return (
                  <tr key={idx}
                    className={isChecked ? 'bg-[#fde8e8]' : idx % 2 === 0 ? 'bg-white' : 'bg-[#f0f7f0]'}
                    onClick={() => {
                      if (!returnMode) return;
                      setReturnLines((prev) => prev.map((l, i) => i === idx ? { ...l, checked: !l.checked } : l));
                    }}
                    style={{ cursor: returnMode ? 'pointer' : 'default' }}
                  >
                    {returnMode && (
                      <td className="px-2 py-[2px] text-center border border-[#cdc]">
                        <input type="checkbox" checked={isChecked}
                          onChange={() => setReturnLines((prev) => prev.map((l, i) => i === idx ? { ...l, checked: !l.checked } : l))}
                          className="w-3 h-3" />
                      </td>
                    )}
                    <td className="px-2 py-[2px] text-center border border-[#cdc]">{idx + 1}</td>
                    <td className="px-2 py-[2px] border border-[#cdc]">{item.productCode}</td>
                    <td className="px-2 py-[2px] border border-[#cdc] font-semibold">{item.productName}</td>
                    <td className="px-2 py-[2px] text-right border border-[#cdc]">{item.rate.toFixed(2)}</td>
                    <td className="px-2 py-[2px] text-center border border-[#cdc]">{item.qty}</td>
                    {returnMode && (
                      <td className="px-2 py-[2px] text-center border border-[#cdc]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="number"
                          min={1}
                          max={item.qty}
                          value={line.returnQty}
                          onChange={(e) => {
                            const v = Math.min(Math.max(parseInt(e.target.value) || 1, 1), item.qty);
                            setReturnLines((prev) => prev.map((l, i) => i === idx ? { ...l, returnQty: v, checked: true } : l));
                          }}
                          className="w-10 h-[18px] text-center text-[10px] border border-[#f39c12] bg-[#fffbe6] font-bold"
                        />
                      </td>
                    )}
                    <td className="px-2 py-[2px] text-right border border-[#cdc] font-semibold">{item.total.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom buttons */}
        <div className="flex items-center gap-2 px-3 py-[4px] border-t" style={{ borderColor: cBorder, background: '#dce6f0' }}>
          {returnMode ? (
            <>
              <button
                disabled={checkedCount === 0}
                onClick={() => {
                  if (!onReturnItems) return;
                  const selected = detailInvoice.items
                    .map((item, idx) => ({ item, returnQty: returnLines[idx]?.returnQty ?? item.qty }))
                    .filter((_, idx) => returnLines[idx]?.checked);
                  onReturnItems(selected);
                  setDetailInvoice(null);
                  onClose();
                }}
                className={`px-4 h-[22px] text-[10px] font-bold border rounded-sm ${
                  checkedCount > 0
                    ? 'border-[#c0392b] bg-[#e74c3c] text-white hover:bg-[#c0392b]'
                    : 'border-[#ccc] bg-[#eee] text-[#999] cursor-not-allowed'
                }`}
              >
                ↩ Process Return ({checkedCount} item{checkedCount !== 1 ? 's' : ''} — {returnTotal.toFixed(2)} refund)
              </button>
              <button onClick={() => setReturnLines(detailInvoice.items.map((i) => ({ checked: true, returnQty: i.qty })))}
                className="px-3 h-[22px] text-[10px] font-bold border border-[#999] bg-[#dce6f0] rounded-sm">
                Select All
              </button>
              <button onClick={() => setReturnLines(detailInvoice.items.map((i) => ({ checked: false, returnQty: i.qty })))}
                className="px-3 h-[22px] text-[10px] font-bold border border-[#999] bg-[#dce6f0] rounded-sm">
                Deselect All
              </button>
            </>
          ) : (
            <button onClick={() => { onLoadReceipt(detailInvoice); setDetailInvoice(null); }}
              className="px-4 h-[22px] text-[10px] font-bold border border-[#2980b9] bg-[#2980b9] text-white rounded-sm">
              Load into POS
            </button>
          )}
          <button onClick={() => setDetailInvoice(null)}
            className="px-4 h-[22px] text-[10px] font-bold border border-[#999] bg-[#dce6f0] rounded-sm">
            Back to List
          </button>
          <div className="flex-1" />
          <button onClick={onClose}
            className="px-4 h-[22px] text-[10px] font-bold border border-[#e74c3c] bg-[#e74c3c] text-white rounded-sm">
            Close
          </button>
        </div>
      </div>
    );
  }

  /* ──── Main search list view ──── */
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col" style={{ background: cBg }}>

      {/* ── Title bar ── */}
      <div className="flex items-center h-[24px] bg-gradient-to-r from-[#4a5568] to-[#718096] px-3 select-none">
        <span className="text-[11px] text-white font-semibold">Search</span>
        <div className="flex-1" />
        <button onClick={onClose}
          className="w-[18px] h-[16px] flex items-center justify-center text-white hover:bg-red-500 rounded-sm text-[11px]">✕</button>
      </div>

      {/* ── Tabs ── */}
      <div className="flex items-center px-2 pt-[2px] gap-[1px] text-[10px]" style={{ background: '#c8d8e4' }}>
        <button onClick={() => setActiveTab('all')}
          className={`px-3 py-[2px] border border-b-0 rounded-t-sm ${activeTab === 'all' ? 'bg-white font-bold border-[#999]' : 'bg-[#dce6f0] border-[#aaa]'}`}>
          All
        </button>
        <button onClick={() => setActiveTab('invoice')}
          className={`px-3 py-[2px] border border-b-0 rounded-t-sm ${activeTab === 'invoice' ? 'bg-white font-bold border-[#999]' : 'bg-[#dce6f0] border-[#aaa]'}`}>
          Invoice
        </button>
      </div>

      {/* ── Filter row 1 ── */}
      <div className="flex items-center gap-2 px-2 py-[3px] border-b text-[10px] flex-wrap" style={{ borderColor: cBorder, background: '#e8eef4' }}>
        <span className="font-semibold">Product Code</span>
        <div className="flex items-center">
          <input type="text" value={productCode} onChange={(e) => setProductCode(e.target.value)}
            className="w-20 h-[20px] text-[10px] px-1 border border-[#999]" />
          <button className="h-[20px] px-1 border border-l-0 border-[#999] bg-[#eee] text-[9px]">▾</button>
        </div>

        <span className="font-semibold ml-1">Sale ID</span>
        <input type="text" value={saleId} onChange={(e) => setSaleId(e.target.value)}
          className="w-14 h-[20px] text-[10px] px-1 border border-[#999]" />

        <span className="font-semibold ml-1">From / To Date</span>
        <div className="flex items-center">
          <input type="text" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
            className="w-[80px] h-[20px] text-[10px] px-1 border border-[#999]" />
          <button className="h-[20px] px-1 border border-l-0 border-[#999] bg-[#eee] text-[8px]">▾</button>
        </div>
        <div className="flex items-center">
          <input type="text" value={toDate} onChange={(e) => setToDate(e.target.value)}
            className="w-[80px] h-[20px] text-[10px] px-1 border border-[#999]" />
          <button className="h-[20px] px-1 border border-l-0 border-[#999] bg-[#eee] text-[8px]">▾</button>
        </div>

        <span className="font-semibold ml-1">Receipt Value Range</span>
        <input type="text" value={rangeMin} onChange={(e) => setRangeMin(e.target.value)}
          className="w-12 h-[20px] text-[10px] px-1 border border-[#999]" />
        <input type="text" value={rangeMax} onChange={(e) => setRangeMax(e.target.value)}
          className="w-12 h-[20px] text-[10px] px-1 border border-[#999]" />

        <span className="font-semibold ml-1">Customer</span>
        <div className="flex items-center">
          <input type="text" value={customer} onChange={(e) => setCustomer(e.target.value)}
            className="w-20 h-[20px] text-[10px] px-1 border border-[#999]" />
          <button className="h-[20px] px-1 border border-l-0 border-[#999] bg-[#eee] text-[9px]">▾</button>
        </div>

        <div className="flex-1" />

        <label className="flex items-center gap-1">
          <input type="checkbox" checked={allPos} onChange={(e) => setAllPos(e.target.checked)} className="w-3 h-3" />
          <span>All POS</span>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={offlineTill} onChange={(e) => setOfflineTill(e.target.checked)} className="w-3 h-3" />
          <span>Offline Till Receipt</span>
        </label>

        <button className="px-3 h-[22px] text-[10px] font-bold border border-[#2980b9] bg-white rounded-sm hover:bg-[#e8f0f8]">
          Search
        </button>
      </div>

      {/* ── Filter row 2 ── */}
      <div className="flex items-center gap-2 px-2 py-[2px] border-b text-[10px]" style={{ borderColor: cBorder, background: '#e8eef4' }}>
        <label className="flex items-center gap-1">
          <input type="checkbox" className="w-3 h-3" />
          <span>#</span>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" className="w-3 h-3" />
          <span>Exp</span>
        </label>
        <span className="font-semibold ml-1">Title</span>
        <input type="text" value={titleSearch} onChange={(e) => setTitleSearch(e.target.value)}
          className="flex-1 h-[20px] text-[10px] px-1 border border-[#999]" />
      </div>

      {/* ── Table header row (separate from scrollable body) ── */}
      <div className="flex items-center text-[10px] font-semibold border-b" style={{ background: '#c8dce8', borderColor: cBorder }}>
        <span className="w-6 px-1 py-[3px] text-center border-r" style={{ borderColor: cBorder }}>✓</span>
        <span className="w-[70px] px-1 py-[3px] border-r" style={{ borderColor: cBorder }}>Receipt #</span>
        <span className="w-[120px] px-1 py-[3px] border-r" style={{ borderColor: cBorder }}>Customer Name</span>
        <span className="w-[90px] px-1 py-[3px] border-r" style={{ borderColor: cBorder }}>Salesperson</span>
        <span className="flex-1 px-1 py-[3px] border-r" style={{ borderColor: cBorder }}>Sale Date</span>
        <span className="w-[80px] px-1 py-[3px] text-right border-r" style={{ borderColor: cBorder }}>Net Total</span>
        <span className="w-[50px] px-1 py-[3px] text-center border-r" style={{ borderColor: cBorder }}>Qty</span>
        <span className="w-[60px] px-1 py-[3px] text-center border-r" style={{ borderColor: cBorder }}>POS Code</span>
        <span className="w-[50px] px-1 py-[3px] text-center border-r" style={{ borderColor: cBorder }}>Copy</span>
        <span className="w-[50px] px-1 py-[3px] text-center">Return</span>
      </div>

      {/* ── Scrollable table body ── */}
      <div className="flex-1 overflow-auto bg-white">
        {filtered.map((inv, idx) => (
          <div key={inv.receiptNo}
            className={`flex items-center text-[10px] border-b cursor-pointer ${idx === selectedRow ? 'bg-[#b8d4f0]' : idx % 2 === 0 ? 'bg-[#f0f8ff]' : 'bg-white'}`}
            style={{ borderColor: '#dde' }}
            onClick={() => setSelectedRow(idx)}
            onDoubleClick={() => setDetailInvoice(inv)}
          >
            <span className="w-6 px-1 py-[2px] text-center border-r" style={{ borderColor: '#dde' }}>
              <input type="checkbox" className="w-3 h-3" />
            </span>
            <span className="w-[70px] px-1 py-[2px] border-r font-semibold" style={{ borderColor: '#dde' }}>{inv.receiptNo}</span>
            <span className="w-[120px] px-1 py-[2px] border-r" style={{ borderColor: '#dde' }}>{inv.customerName}</span>
            <span className="w-[90px] px-1 py-[2px] border-r" style={{ borderColor: '#dde' }}>{inv.salesperson}</span>
            <span className="flex-1 px-1 py-[2px] border-r" style={{ borderColor: '#dde' }}>{inv.saleDate}</span>
            <span className="w-[80px] px-1 py-[2px] text-right border-r" style={{ borderColor: '#dde' }}>{inv.netTotal.toFixed(2)}</span>
            <span className="w-[50px] px-1 py-[2px] text-center border-r" style={{ borderColor: '#dde' }}>{inv.qty}</span>
            <span className="w-[60px] px-1 py-[2px] text-center border-r" style={{ borderColor: '#dde' }}>{inv.posCode}</span>
            <span className="w-[50px] px-1 py-[2px] text-center border-r" style={{ borderColor: '#dde' }}>
              <button className="text-[#2980b9] underline text-[10px] hover:text-[#1a5276]">Copy</button>
            </span>
            <span className="w-[50px] px-1 py-[2px] text-center">
              <button className="text-[#2980b9] underline text-[10px] hover:text-[#1a5276]">Return</button>
            </span>
          </div>
        ))}
      </div>

      {/* ── Yellow summary row ── */}
      <div className="flex items-center text-[10px] font-bold border-t" style={{ background: cYellow, borderColor: cBorder }}>
        <span className="w-6 px-1 py-[2px] text-center border-r" style={{ borderColor: cBorder }}>{filtered.length}</span>
        <span className="w-[70px] px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="w-[120px] px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="w-[90px] px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="flex-1 px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="w-[80px] px-1 py-[2px] text-right border-r" style={{ borderColor: cBorder }}>{totalNet.toFixed(2)}</span>
        <span className="w-[50px] px-1 py-[2px] text-center border-r" style={{ borderColor: cBorder }}>{totalQty}</span>
        <span className="w-[60px] px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="w-[50px] px-1 py-[2px] border-r" style={{ borderColor: cBorder }} />
        <span className="w-[50px] px-1 py-[2px]" />
      </div>

      {/* ── Record nav ── */}
      <div className="flex items-center gap-1 px-2 py-[2px] border-t text-[10px]" style={{ borderColor: cBorder, background: '#e8ecf0' }}>
        <span>Record</span>
        <button className="px-1 border border-[#999] bg-white text-[9px]">|◀</button>
        <button className="px-1 border border-[#999] bg-white text-[9px]">◀</button>
        <input type="text" value={selectedRow >= 0 ? selectedRow + 1 : 0} readOnly
          className="w-8 h-[18px] text-center text-[10px] bg-white" />
        <span>Of {filtered.length}</span>
        <button className="px-1 border border-[#999] bg-white text-[9px]">▶</button>
        <button className="px-1 border border-[#999] bg-white text-[9px]">▶|</button>
      </div>

      {/* ── Footer toolbar ── */}
      <div className="flex items-center gap-[2px] px-2 py-[1px] border-t" style={{ borderColor: cBorder, background: '#c0d8c0' }}>
        {[
          { icon: '|◀', bg: '#2980b9' }, { icon: '◀◀', bg: '#2980b9' }, { icon: '◀', bg: '#2980b9' },
          { icon: '▶', bg: '#2980b9' }, { icon: '▶▶', bg: '#2980b9' },
          { icon: '⟳', bg: '#e67e22' },
          { icon: '+', bg: '#27ae60' }, { icon: '💾', bg: '#2980b9' },
          { icon: '✏️', bg: '#f39c12' }, { icon: '▦', bg: '#8e44ad' },
          { icon: '−', bg: '#e74c3c' }, { icon: '⊘', bg: '#95a5a6' },
          { icon: '●', bg: '#2980b9' },
        ].map((b, i) => (
          <button key={i} className="w-[24px] h-[24px] rounded-[2px] flex items-center justify-center text-white text-[11px] font-bold border border-white/30 shadow-sm"
            style={{ background: b.bg }}>{b.icon}</button>
        ))}
        <div className="flex-1" />
        <button onClick={onClose}
          className="px-4 h-[22px] text-[10px] font-bold border border-[#e74c3c] bg-[#e74c3c] text-white rounded-sm">
          Close
        </button>
      </div>
    </div>
  );
};

export default SearchReceiptPopup;
