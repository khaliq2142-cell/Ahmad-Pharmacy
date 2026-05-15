import React from 'react';

interface SidebarProps {
  activeView: string;
  onNavigate: (view: string) => void;
}

interface NavItem {
  label: string;
  key: string;
  shortcut?: string;
  icon: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: 'DAILY OPERATIONS',
    items: [
      { label: 'Dashboard', key: 'dashboard', shortcut: 'F1', icon: '📊' },
      { label: 'Sales / POS', key: 'pos', shortcut: 'F5', icon: '🛒' },
    ],
  },
  {
    title: 'INVENTORY',
    items: [
      { label: 'Medicines', key: 'medicines', shortcut: 'F2', icon: '💊' },
      { label: 'Add Stock', key: 'addstock', shortcut: 'F3', icon: '📦' },
      { label: 'Expiry Watch', key: 'expiry', icon: '⏰' },
      { label: 'Short Stock', key: 'shortstock', icon: '📉' },
      { label: 'Stock Audit', key: 'stockaudit', icon: '🔍' },
    ],
  },
  {
    title: 'PURCHASING',
    items: [
      { label: 'Purchase Entry', key: 'purchase', shortcut: 'F4', icon: '🧾' },
      { label: 'Purchase History', key: 'purchasehistory', icon: '📋' },
      { label: 'Suppliers', key: 'suppliers', shortcut: 'F7', icon: '🏭' },
    ],
  },
  {
    title: 'CUSTOMERS',
    items: [
      { label: 'Returns', key: 'returns', icon: '↩️' },
      { label: 'Expenses', key: 'expenses', icon: '💰' },
    ],
  },
  {
    title: 'REPORTS & ADMIN',
    items: [
      { label: 'Reports', key: 'reports', shortcut: 'F8', icon: '📈' },
      { label: 'Export CSV', key: 'export', icon: '📤' },
      { label: 'Users', key: 'users', shortcut: 'F6', icon: '👤' },
    ],
  },
];

const Sidebar: React.FC<SidebarProps> = ({ activeView, onNavigate }) => {
  return (
    <div className="w-[210px] flex-shrink-0 flex flex-col bg-gradient-to-b from-[#d6eaf8] to-[#aed6f1] border-r border-[#85c1e9] overflow-y-auto">
      {/* Pharmacy branding */}
      <div className="px-3 py-3 border-b border-[#85c1e9]">
        <div className="text-[13px] font-extrabold text-[#1a5276] leading-tight">
          AHMAD WELLNESS
        </div>
        <div className="text-[10px] font-bold text-[#2980b9] tracking-wider">
          PHARMACY
        </div>
      </div>

      {/* Navigation groups */}
      <div className="flex-1 py-1">
        {navGroups.map((group) => (
          <div key={group.title} className="mb-1">
            <div className="px-3 py-1.5 text-[9px] font-extrabold text-[#1a5276] tracking-[0.1em] opacity-70 uppercase">
              {group.title}
            </div>
            {group.items.map((item) => {
              const isActive = activeView === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onNavigate(item.key)}
                  className={`w-full flex items-center gap-2 px-3 py-[6px] text-left transition-all ${
                    isActive
                      ? 'bg-[#2980b9] text-white shadow-sm'
                      : 'text-[#1a5276] hover:bg-[#bee0f5] hover:text-[#154360]'
                  }`}
                >
                  <span className="text-[13px] w-5 text-center flex-shrink-0">{item.icon}</span>
                  <span className="text-[11px] font-semibold flex-1">{item.label}</span>
                  {item.shortcut && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0 rounded ${
                        isActive
                          ? 'bg-[#1a6da0] text-[#bee0f5]'
                          : 'bg-[#bee0f5] text-[#2980b9]'
                      }`}
                    >
                      {item.shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom status */}
      <div className="px-3 py-2 border-t border-[#85c1e9] bg-[#aed6f1]/50">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#27ae60] animate-pulse" />
          <span className="text-[10px] text-[#1a5276] font-semibold">System Online</span>
        </div>
        <div className="text-[9px] text-[#2980b9] mt-0.5">Terminal 01 • v2.0</div>
      </div>
    </div>
  );
};

export default Sidebar;
