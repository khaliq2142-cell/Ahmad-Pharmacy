/**
 * Thin client for the Flask /api/pos/* endpoints.
 * Falls back to local SAMPLE_INVENTORY in components if the backend is unreachable.
 */
const BASE = (typeof window !== 'undefined' && (window as any).__POS_API__)
  ? (window as any).__POS_API__
  : 'http://127.0.0.1:5000/api/pos';

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status, data });
  }
  return data as T;
}

export interface ApiProduct {
  id: number;
  product_code: string;
  product_name: string;
  unit: string;
  pack_size: number;
  generic: string;
  manufacturer: string;
  tax_pct: number;
  sale_price: number;
  last_cost: number;
  stock: number;
}

export const posApi = {
  // products
  searchProducts: (q = '', limit = 200) =>
    req<{ products: ApiProduct[]; count: number }>(`/products?q=${encodeURIComponent(q)}&limit=${limit}`),

  getProduct: (code: string) =>
    req<ApiProduct>(`/products/${encodeURIComponent(code)}`),

  productBatches: (id: number) =>
    req<{ batches: any[] }>(`/products/${id}/batches`),

  productHistory: (id: number) =>
    req<{ history: any[] }>(`/products/${id}/history`),

  inventory: () => req<{ inventory: any[] }>(`/inventory`),

  // sales
  createSale: (payload: any) =>
    req<any>(`/sales`, { method: 'POST', body: JSON.stringify(payload) }),

  listSales: (limit = 50) => req<{ sales: any[] }>(`/sales?limit=${limit}`),

  getSale: (receiptNo: string) =>
    req<any>(`/sales/${encodeURIComponent(receiptNo)}`),

  returnSale: (receiptNo: string, items: { sale_item_id: number; qty: number }[]) =>
    req<any>(`/sales/${encodeURIComponent(receiptNo)}/return`, {
      method: 'POST', body: JSON.stringify({ items }),
    }),

  // purchase / GRN
  createPurchase: (payload: any) =>
    req<any>(`/purchase`, { method: 'POST', body: JSON.stringify(payload) }),

  listPurchases: () => req<{ purchases: any[] }>(`/purchase`),

  getPurchase: (grn: string) =>
    req<any>(`/purchase/${encodeURIComponent(grn)}`),

  // customers / suppliers
  listCustomers: () => req<{ customers: any[] }>(`/customers`),
  createCustomer: (payload: any) =>
    req<any>(`/customers`, { method: 'POST', body: JSON.stringify(payload) }),

  listSuppliers: () => req<{ suppliers: any[] }>(`/suppliers`),
  createSupplier: (payload: any) =>
    req<any>(`/suppliers`, { method: 'POST', body: JSON.stringify(payload) }),

  // calc preview
  calcLine: (payload: any) =>
    req<any>(`/calc/line`, { method: 'POST', body: JSON.stringify(payload) }),
  calcCart: (payload: any) =>
    req<any>(`/calc/cart`, { method: 'POST', body: JSON.stringify(payload) }),
};
