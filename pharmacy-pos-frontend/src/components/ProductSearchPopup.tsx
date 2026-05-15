import React, { useState, useEffect, useRef, useCallback } from 'react';
import { InventoryItem } from '../types';

interface ProductSearchPopupProps {
  visible: boolean;
  title: string;
  inventory: InventoryItem[];
  holdMode: boolean;
  onSelect: (item: InventoryItem, qty: number) => void;
  onClose: () => void;
}

const ProductSearchPopup: React.FC<ProductSearchPopupProps> = ({
  visible,
  title,
  inventory,
  holdMode,
  onSelect,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState('1');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'code' | 'alternate'>('code');
  const searchRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);
  const [focusField, setFocusField] = useState<'search' | 'qty'>('search');
  const [altFocusField, setAltFocusField] = useState<'list' | 'qty'>('list');
  const altQtyRef = useRef<HTMLInputElement>(null);

  const filtered = inventory.filter(
    (item) =>
      item.productCode.toLowerCase().includes(search.toLowerCase()) ||
      item.productName.toLowerCase().includes(search.toLowerCase()) ||
      item.generic.toLowerCase().includes(search.toLowerCase()) ||
      item.manufacturer.toLowerCase().includes(search.toLowerCase())
  );

  // Alternate: same generic as selected product, stock > 0, exclude self
  const selectedProduct = filtered[selectedIndex] || null;
  const alternates = selectedProduct
    ? inventory.filter(
        (item) =>
          item.generic.toLowerCase() === selectedProduct.generic.toLowerCase() &&
          item.productCode !== selectedProduct.productCode &&
          item.stock > 0
      )
    : [];
  const [altSelectedIndex, setAltSelectedIndex] = useState(0);
  const altTableRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    setAltSelectedIndex(0);
    setAltFocusField('list');
  }, [selectedProduct?.productCode, activeTab]);

  useEffect(() => {
    if (visible) {
      setSearch('');
      setQty('1');
      setSelectedIndex(0);
      setFocusField('search');
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [visible]);

  useEffect(() => {
    if (focusField === 'search') {
      searchRef.current?.focus();
    } else {
      qtyRef.current?.focus();
      qtyRef.current?.select();
    }
  }, [focusField]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  useEffect(() => {
    if (tableBodyRef.current) {
      const row = tableBodyRef.current.children[selectedIndex] as HTMLElement;
      if (row) {
        row.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  const handleConfirmSelection = useCallback(() => {
    if (filtered.length > 0 && filtered[selectedIndex]) {
      const parsedQty = parseFloat(qty) || 1;
      onSelect(filtered[selectedIndex], parsedQty);
      if (holdMode) {
        setSearch('');
        setQty('1');
        setSelectedIndex(0);
        setFocusField('search');
        setTimeout(() => searchRef.current?.focus(), 50);
      } else {
        onClose();
      }
    }
  }, [filtered, selectedIndex, qty, holdMode, onSelect, onClose]);

  // Scroll alternate row into view
  useEffect(() => {
    if (activeTab === 'alternate' && altTableRef.current) {
      const row = altTableRef.current.children[altSelectedIndex] as HTMLElement;
      if (row) row.scrollIntoView({ block: 'nearest' });
    }
  }, [altSelectedIndex, activeTab]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Alternate tab keyboard
      if (activeTab === 'alternate') {
        if (altFocusField === 'list') {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAltSelectedIndex((prev) => Math.min(prev + 1, alternates.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAltSelectedIndex((prev) => Math.max(prev - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (alternates.length > 0) {
              setAltFocusField('qty');
              setTimeout(() => { altQtyRef.current?.focus(); altQtyRef.current?.select(); }, 50);
            }
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setActiveTab('code');
          }
        } else if (altFocusField === 'qty') {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (alternates.length > 0 && alternates[altSelectedIndex]) {
              const parsedQty = parseFloat(qty) || 1;
              onSelect(alternates[altSelectedIndex], parsedQty);
              if (!holdMode) onClose();
              else {
                setActiveTab('code');
                setSearch('');
                setSelectedIndex(0);
                setFocusField('search');
                setTimeout(() => searchRef.current?.focus(), 50);
              }
            }
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setAltFocusField('list');
          }
        }
        return;
      }

      // Code tab keyboard
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (focusField === 'search') {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          setFocusField('qty');
        } else if (e.key === 'PageDown') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 10, filtered.length - 1));
        } else if (e.key === 'PageUp') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 10, 0));
        }
      } else if (focusField === 'qty') {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleConfirmSelection();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setFocusField('search');
        }
      }
    },
    [activeTab, alternates, altSelectedIndex, qty, focusField, filtered.length, handleConfirmSelection, onClose, holdMode, onSelect]
  );

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.35)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex flex-col bg-[#dfe9f3] border border-[#7f8c8d] shadow-2xl"
        style={{ width: '1000px', height: '600px' }}
        onKeyDown={handleKeyDown}
      >
        {/* Title Bar — Candela style */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#4a90b8] to-[#6ba9c9] text-white px-2 py-1 select-none border-b border-[#2c5878]">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-white text-[#2980b9] text-[10px] font-bold flex items-center justify-center">©</span>
            <span className="font-semibold text-[12px]">Product Code Help</span>
          </div>
          <button
            onClick={onClose}
            className="text-white hover:bg-red-600 px-2 py-0 text-[14px] leading-none font-bold"
          >
            ×
          </button>
        </div>

        {/* Sub-title strip */}
        <div className="flex items-center bg-[#dfe9f3] px-2 py-1 border-b border-[#a0b4c8]">
          <span className="text-[11px] font-bold text-[#1a3a50]">Product Code Help</span>
          <div className="flex-1" />
          <button
            className={`px-3 py-[2px] text-[10px] font-semibold border-r border-[#bdc3c7] ${activeTab === 'alternate' ? 'bg-white border border-b-0 text-[#2c3e50]' : 'bg-transparent text-[#7f8c8d] hover:bg-white/40'}`}
            onClick={() => setActiveTab(activeTab === 'alternate' ? 'code' : 'alternate')}
          >
            Alternate Products
          </button>
        </div>

        {/* Toolbar row: search + colored buttons */}
        <div className="flex items-center gap-2 px-2 py-2 bg-[#dfe9f3] border-b border-[#a0b4c8]">
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[200px] h-[22px] text-[11px] border border-[#999] px-2 bg-white"
            placeholder=""
            onFocus={() => setFocusField('search')}
          />
          <input
            ref={qtyRef}
            type="number"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-[80px] h-[22px] text-[11px] border border-[#999] px-2 text-center bg-white"
            min="1"
            onFocus={() => setFocusField('qty')}
          />
          <div className="flex-1" />
          {/* Colored action icons */}
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[12px] border border-[#7a4a25]" style={{ background: '#a0522d', color: '#fff' }} title="Filter">📁</button>
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[14px] border border-[#7a1818] font-bold" style={{ background: '#c0392b', color: '#fff' }} title="Clear">×</button>
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[12px] border border-[#1d6280]" style={{ background: '#34495e', color: '#fff' }} title="Grid">▦</button>
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[12px] border border-[#999]" style={{ background: '#ecf0f1' }} title="Page">📑</button>
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[12px] border border-[#1d6280]" style={{ background: '#2980b9', color: '#fff' }} title="Sort">▲</button>
          <button className="w-[26px] h-[22px] flex items-center justify-center text-[10px] border border-[#999]" style={{ background: '#ecf0f1' }} title="Wave">〰</button>
          <button onClick={onClose} className="w-[26px] h-[22px] flex items-center justify-center text-[14px] border border-[#7a1818] font-bold" style={{ background: '#e74c3c', color: '#fff' }} title="Close">×</button>
        </div>

        {/* Table area */}
        {activeTab === 'code' ? (
          <>
            <div className="flex-1 overflow-auto mx-1 mb-0 border border-[#a0b4c8] bg-white">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0">
                  <tr className="bg-[#c8d6e0]">
                    <th className="w-[110px] px-2 py-[3px] text-left border border-[#a0b4c8] font-semibold">Product Code</th>
                    <th className="px-2 py-[3px] text-left border border-[#a0b4c8] font-semibold">Product Name</th>
                    <th className="w-[80px] px-2 py-[3px] text-right border border-[#a0b4c8] font-semibold">Price</th>
                    <th className="w-[70px] px-2 py-[3px] text-center border border-[#a0b4c8] font-semibold">Tax At R...</th>
                    <th className="w-[70px] px-2 py-[3px] text-center border border-[#a0b4c8] font-semibold">Load</th>
                  </tr>
                  {/* Search filter row under header */}
                  <tr className="bg-white">
                    <td className="border border-[#a0b4c8] p-0" colSpan={2}>
                      <div className="flex items-center gap-1 px-1">
                        <span className="text-[10px] text-[#888]">🔍</span>
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="flex-1 h-[20px] text-[10px] px-1 outline-none italic text-[#888]"
                          placeholder="Search here..."
                        />
                      </div>
                    </td>
                    <td className="border border-[#a0b4c8]" />
                    <td className="border border-[#a0b4c8]" />
                    <td className="border border-[#a0b4c8]" />
                  </tr>
                </thead>
                <tbody ref={tableBodyRef}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-gray-400">
                        No products found
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item, i) => {
                      const isSelected = i === selectedIndex;
                      return (
                        <tr
                          key={item.productCode + i}
                          className="cursor-pointer"
                          style={{
                            background: isSelected ? '#fff' : i % 2 === 0 ? '#fff' : '#eaf2f8',
                            outline: isSelected ? '2px dotted #2980b9' : 'none',
                            outlineOffset: '-2px',
                          }}
                          onClick={() => {
                            setSelectedIndex(i);
                            setFocusField('qty');
                          }}
                          onDoubleClick={() => {
                            setSelectedIndex(i);
                            handleConfirmSelection();
                          }}
                        >
                          <td className="px-2 py-[3px] border border-[#d8e0e8]" style={{ color: isSelected ? '#1a3a50' : '#1a3a50', fontWeight: isSelected ? 600 : 400 }}>{item.productCode}</td>
                          <td className="px-2 py-[3px] border border-[#d8e0e8]" style={{ color: '#1a3a50', fontWeight: isSelected ? 600 : 400 }}>{item.productName}</td>
                          <td className="px-2 py-[3px] border border-[#d8e0e8] text-right">{item.price.toFixed(2)}</td>
                          <td className="px-2 py-[3px] border border-[#d8e0e8] text-center">
                            <span className="inline-block w-[12px] h-[12px] border border-[#888] bg-[#f5f5f5]" />
                          </td>
                          <td className="px-2 py-[3px] border border-[#d8e0e8] text-center">
                            <button
                              className="text-[11px] text-[#2980b9] hover:underline font-semibold"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedIndex(i);
                                handleConfirmSelection();
                              }}
                            >
                              Load
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {/* Record nav footer */}
            <div className="flex items-center gap-1 px-2 py-[3px] bg-[#dfe9f3] border-t border-[#a0b4c8] text-[10px]">
              <span className="font-semibold mr-1">Record</span>
              <button onClick={() => setSelectedIndex(0)} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">|◀</button>
              <button onClick={() => setSelectedIndex((p) => Math.max(0, p - 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">◀</button>
              <input readOnly value={filtered.length > 0 ? selectedIndex + 1 : 0} className="w-[40px] h-[16px] text-center text-[10px] border border-[#999] bg-white" />
              <span className="mx-1">of {filtered.length.toLocaleString()}</span>
              <button onClick={() => setSelectedIndex((p) => Math.min(filtered.length - 1, p + 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">▶</button>
              <button onClick={() => setSelectedIndex(filtered.length - 1)} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">▶|</button>
              <div className="flex-1" />
              <span className="text-[#555]">{holdMode ? 'HOLD: popup stays open' : 'ENTER to select • ESC to close'}</span>
            </div>
          </>
        ) : (
          <>
            {/* Alternate tab header */}
            <div className="px-3 py-2 bg-[#fff3cd] border-b border-[#f0d88a] text-xs flex items-center gap-3">
              <div>
                <span className="font-bold text-[#856404]">Alternate for: </span>
                <span className="font-semibold text-[#856404]">{selectedProduct?.productName}</span>
                <span className="ml-2 text-[#856404]">(Generic: {selectedProduct?.generic})</span>
              </div>
              <div className="flex-1" />
              <label className="text-xs font-semibold text-[#856404]">Qty:</label>
              <input
                ref={altQtyRef}
                type="number"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                min="1"
                className={`w-16 h-6 text-xs border px-2 text-center ${altFocusField === 'qty' ? 'border-[#f39c12] bg-[#fffbe6] ring-2 ring-[#f39c12] font-bold' : 'border-[#999] bg-white'}`}
                onFocus={() => setAltFocusField('qty')}
              />
            </div>
            <div className="flex-1 overflow-auto mx-1 mb-1 border border-[#aab] bg-white">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#d5dde5]">
                    <th className="w-24 px-2 py-1 text-left border border-[#aab]">Product Code</th>
                    <th className="px-2 py-1 text-left border border-[#aab]">Product Name</th>
                    <th className="w-16 px-2 py-1 text-right border border-[#aab]">Price</th>
                    <th className="w-14 px-2 py-1 text-right border border-[#aab]">Stock</th>
                    <th className="w-14 px-2 py-1 text-right border border-[#aab]">Pack Qty</th>
                    <th className="px-2 py-1 text-left border border-[#aab]">Generic</th>
                    <th className="px-2 py-1 text-left border border-[#aab]">Manufacturer</th>
                    <th className="w-12 px-2 py-1 text-center border border-[#aab]">Load</th>
                  </tr>
                </thead>
                <tbody ref={altTableRef}>
                  {alternates.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-gray-400">
                        No alternate products available (same generic with stock &gt; 0)
                      </td>
                    </tr>
                  ) : (
                    alternates.map((item, i) => (
                      <tr
                        key={item.productCode}
                        className={`cursor-pointer ${
                          i === altSelectedIndex
                            ? 'bg-[#0078d7] text-white'
                            : i % 2 === 0
                            ? 'bg-white'
                            : 'bg-[#f0f4f8]'
                        } hover:bg-[#0078d7] hover:text-white`}
                        onClick={() => setAltSelectedIndex(i)}
                        onDoubleClick={() => {
                          const parsedQty = parseFloat(qty) || 1;
                          onSelect(item, parsedQty);
                          if (!holdMode) onClose();
                          else setActiveTab('code');
                        }}
                      >
                        <td className="px-2 py-0.5 border border-[#ddd]">{item.productCode}</td>
                        <td className="px-2 py-0.5 border border-[#ddd] font-semibold">{item.productName}</td>
                        <td className="px-2 py-0.5 border border-[#ddd] text-right">{item.price.toFixed(2)}</td>
                        <td className="px-2 py-0.5 border border-[#ddd] text-right font-semibold text-green-700">{item.stock}</td>
                        <td className="px-2 py-0.5 border border-[#ddd] text-right">{item.packQty}</td>
                        <td className="px-2 py-0.5 border border-[#ddd]">{item.generic}</td>
                        <td className="px-2 py-0.5 border border-[#ddd]">{item.manufacturer}</td>
                        <td className="px-2 py-0.5 border border-[#ddd] text-center">
                          <button
                            className="text-[10px] text-blue-600 hover:underline font-bold"
                            onClick={(e) => {
                              e.stopPropagation();
                              const parsedQty = parseFloat(qty) || 1;
                              onSelect(item, parsedQty);
                              if (!holdMode) onClose();
                              else setActiveTab('code');
                            }}
                          >
                            Load
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {/* Status bar */}
            <div className="flex items-center justify-between px-3 py-1 bg-[#dce1e3] border-t border-[#bdc3c7] text-[10px] text-[#555]">
              <span>{alternates.length} alternate(s) found for "{selectedProduct?.generic}"</span>
              <span>Double-click or click Load to add to cart</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ProductSearchPopup;
