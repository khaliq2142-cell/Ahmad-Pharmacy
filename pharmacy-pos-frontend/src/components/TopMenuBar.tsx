import React, { useState, useRef, useEffect, useCallback } from 'react';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface SubItem {
  label: string;
  key: string;
  shortcut?: string;
  divider?: boolean;
}

interface MenuItem {
  label: string;
  key: string;
  items?: SubItem[];
  action?: string;
}

interface ToolbarBtn {
  color: string;
  icon: string;
  label: string;
  key: string;
}

interface TopMenuBarProps {
  onNavigate?: (view: string) => void;
}

/* ------------------------------------------------------------------ */
/*  Menu Structure                                                     */
/* ------------------------------------------------------------------ */
const menus: MenuItem[] = [
  { label: 'Configuration', key: 'configuration' },
  {
    label: 'Shop Activities',
    key: 'shop',
    items: [
      { label: 'Dashboard', key: 'dashboard', shortcut: 'F1' },
      { label: 'Sales / POS', key: 'pos', shortcut: 'F5' },
    ],
  },
  {
    label: 'Customer Club',
    key: 'customer',
    items: [
      { label: 'Returns', key: 'returns' },
      { label: 'Expenses', key: 'expenses' },
    ],
  },
  {
    label: 'Purchase',
    key: 'purchase_menu',
    items: [
      { label: 'GRN (Purchase)', key: 'grn', shortcut: 'F4' },
      { label: 'Purchase History', key: 'purchasehistory' },
      { label: 'Suppliers', key: 'suppliers', shortcut: 'F7' },
    ],
  },
  {
    label: 'Inventory',
    key: 'inventory_menu',
    items: [
      { label: 'Medicines', key: 'medicines', shortcut: 'F2' },
      { label: 'Add Stock', key: 'addstock', shortcut: 'F3' },
      { label: '─', key: '_div1', divider: true },
      { label: 'Expiry Watch', key: 'expiry' },
      { label: 'Short Stock', key: 'shortstock' },
      { label: 'Stock Audit', key: 'stockaudit' },
    ],
  },
  {
    label: 'Reports',
    key: 'reports_menu',
    items: [
      { label: 'Reports', key: 'reports', shortcut: 'F8' },
      { label: 'Export CSV', key: 'export' },
    ],
  },
  { label: 'Utilities', key: 'utilities' },
  {
    label: 'Security',
    key: 'security_menu',
    items: [
      { label: 'Users', key: 'users', shortcut: 'F6' },
    ],
  },
  { label: 'Window', key: 'window' },
  { label: 'Log Off', key: 'logoff', action: 'logout' },
];

const toolbarButtons: ToolbarBtn[] = [
  { color: '#27ae60', icon: '🏠', label: 'Dashboard', key: 'dashboard' },
  { color: '#e67e22', icon: '🛒', label: 'POS', key: 'pos' },
  { color: '#2ecc71', icon: '📊', label: 'Reports', key: 'reports' },
  { color: '#8e44ad', icon: '💊', label: 'Medicines', key: 'medicines' },
  { color: '#16a085', icon: '📋', label: 'Inventory', key: 'medicines' },
  { color: '#e74c3c', icon: '⏰', label: 'Expiry', key: 'expiry' },
  { color: '#c0392b', icon: '📦', label: 'Stock', key: 'addstock' },
  { color: '#7c3aed', icon: '🧾', label: 'Purchase', key: 'purchase' },
  { color: '#0891b2', icon: '👤', label: 'Users', key: 'users' },
  { color: '#2563eb', icon: '💰', label: 'Expenses', key: 'expenses' },
  { color: '#1d4ed8', icon: '↩️', label: 'Returns', key: 'returns' },
  { color: '#0284c7', icon: '🏭', label: 'Suppliers', key: 'suppliers' },
  { color: '#4f46e5', icon: '📤', label: 'Export', key: 'export' },
  { color: '#e11d48', icon: '🔍', label: 'Search', key: 'pos' },
  { color: '#059669', icon: '💵', label: 'Sales', key: 'pos' },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */
const TopMenuBar: React.FC<TopMenuBarProps> = ({ onNavigate }) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleMenuClick = useCallback(
    (menu: MenuItem) => {
      if (menu.action) {
        onNavigate?.(menu.action);
        setOpenMenu(null);
        return;
      }
      if (menu.items) {
        setOpenMenu((prev) => (prev === menu.key ? null : menu.key));
      } else {
        setOpenMenu(null);
      }
    },
    [onNavigate]
  );

  const handleSubItemClick = useCallback(
    (item: SubItem) => {
      if (item.divider) return;
      onNavigate?.(item.key);
      setOpenMenu(null);
    },
    [onNavigate]
  );

  const handleMenuEnter = useCallback(
    (menu: MenuItem) => {
      if (openMenu !== null && menu.items) {
        setOpenMenu(menu.key);
      }
    },
    [openMenu]
  );

  return (
    <div className="flex-shrink-0" ref={barRef}>
      {/* ====== TITLE BAR ====== */}
      <div className="flex items-center h-[22px] bg-gradient-to-r from-[#4a5568] to-[#718096] px-2 select-none">
        <span className="text-[10px] text-white/90 font-medium tracking-wide">
          Ahmad Pharmacy — POS System v2.0
        </span>
        <div className="flex-1" />
        <div className="flex items-center gap-[1px]">
          <button className="w-[18px] h-[14px] flex items-center justify-center text-white/80 hover:bg-white/20 rounded-sm text-[10px]">─</button>
          <button className="w-[18px] h-[14px] flex items-center justify-center text-white/80 hover:bg-white/20 rounded-sm text-[10px]">□</button>
          <button className="w-[18px] h-[14px] flex items-center justify-center text-white/80 hover:bg-red-500 rounded-sm text-[10px]">✕</button>
        </div>
      </div>

      {/* ====== MENU BAR ====== */}
      <div className="flex items-center bg-[#f0f0f0] border-b border-[#bbb] px-0.5 h-[24px] relative z-50">
        {menus.map((menu) => (
          <div key={menu.key} className="relative">
            <button
              className={`px-2 py-0 text-[11px] transition-colors ${
                openMenu === menu.key
                  ? 'bg-[#2980b9] text-white'
                  : 'text-[#333] hover:bg-[#dbeafe] hover:text-[#1e40af]'
              }`}
              onClick={() => handleMenuClick(menu)}
              onMouseEnter={() => handleMenuEnter(menu)}
            >
              {menu.label}
            </button>

            {menu.items && openMenu === menu.key && (
              <div className="absolute top-full left-0 mt-0 bg-[#f7fbff] border border-[#a0b4c8] shadow-lg min-w-[190px] py-0.5 z-50">
                {menu.items.map((sub) =>
                  sub.divider ? (
                    <div key={sub.key} className="border-t border-[#c8d6e0] my-0.5 mx-2" />
                  ) : (
                    <button
                      key={sub.key}
                      className="w-full flex items-center justify-between px-3 py-[3px] text-[11px] text-[#1a3a50] hover:bg-[#2980b9] hover:text-white transition-colors text-left"
                      onClick={() => handleSubItemClick(sub)}
                    >
                      <span>{sub.label}</span>
                      {sub.shortcut && (
                        <span className="text-[9px] font-bold opacity-60 ml-4">{sub.shortcut}</span>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ====== ICON TOOLBAR ====== */}
      <div className="flex items-center gap-[3px] px-2 py-[3px] bg-[#e8ecf0] border-b border-[#bbb]">
        {toolbarButtons.map((btn, i) => (
          <button
            key={i}
            onClick={() => onNavigate?.(btn.key)}
            className="group relative w-[30px] h-[30px] rounded-[3px] border border-white/30 shadow-sm hover:scale-110 hover:shadow-md transition-all duration-150 flex items-center justify-center"
            style={{ background: btn.color }}
            title={btn.label}
          >
            <span className="text-[14px] drop-shadow-sm">{btn.icon}</span>
            <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[8px] font-bold text-[#333] bg-[#fef9c3] border border-[#d4a] px-1 rounded shadow opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none">
              {btn.label}
            </span>
          </button>
        ))}
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-[#666]">Select Shop</span>
          <span className="text-[10px] font-semibold bg-white px-2 py-0.5 border border-[#aaa] text-[#333]">
            [POS] AHMAD WELLNESS
          </span>
          <span className="text-[9px] text-[#2980b9] hover:underline cursor-pointer">Learn</span>
          <span className="text-[9px] text-[#2980b9] hover:underline cursor-pointer">Download</span>
        </div>
      </div>
    </div>
  );
};

export default TopMenuBar;
