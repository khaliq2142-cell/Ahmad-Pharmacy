export interface InventoryItem {
  productCode: string;
  productName: string;
  price: number;
  stock: number;
  tax: number;
  packQty: number;
  generic: string;
  manufacturer: string;
  tradePercent: number;
}

export interface CartItem {
  sr: number;
  productCode: string;
  productName: string;
  rate: number;
  costPrice: number;
  qty: number;
  uDiscount: number;
  discount: number;
  margin: number;
  marginPct: number;
  total: number;
  isReturn?: boolean;
  // GRN-specific optional fields
  unit?: string;
  rPkc?: number;
  pack?: number;
  batchNo?: string;
  expiryDate?: string;
  comment?: string;
}

export interface PopupMode {
  type: 'f4' | 'f1';
  title: string;
}

export interface InvoiceItem {
  productCode: string;
  productName: string;
  rate: number;
  qty: number;
  discount: number;
  total: number;
}

export interface Invoice {
  receiptNo: number;
  customerName: string;
  salesperson: string;
  saleDate: string;
  netTotal: number;
  qty: number;
  posCode: string;
  items: InvoiceItem[];
}