import React, { useState, useEffect, useCallback, useRef } from 'react';
import { InventoryItem, CartItem, PopupMode, Invoice } from '../types';
import ProductSearchPopup from './ProductSearchPopup';
import SearchReceiptPopup from './SearchReceiptPopup';
import { posApi } from '../services/posApi';

const SAMPLE_INVENTORY: InventoryItem[] = [
  { productCode: 'MED001', productName: 'Panadol Extra 500mg', price: 150.00, stock: 200, tax: 0, packQty: 10, generic: 'Paracetamol', manufacturer: 'GSK Pakistan', tradePercent: 14.5 },
  { productCode: 'MED002', productName: 'Brufen 400mg', price: 120.00, stock: 150, tax: 0, packQty: 30, generic: 'Ibuprofen', manufacturer: 'Abbott', tradePercent: 15 },
  { productCode: 'MED003', productName: 'Augmentin 625mg', price: 850.00, stock: 80, tax: 0, packQty: 6, generic: 'Amoxicillin+Clavulanate', manufacturer: 'GSK Pakistan', tradePercent: 12 },
  { productCode: 'MED004', productName: 'Flagyl 400mg', price: 95.00, stock: 300, tax: 0, packQty: 20, generic: 'Metronidazole', manufacturer: 'Sanofi', tradePercent: 15 },
  { productCode: 'MED005', productName: 'Risek 20mg', price: 280.00, stock: 120, tax: 0, packQty: 14, generic: 'Omeprazole', manufacturer: 'Getz Pharma', tradePercent: 13 },
  { productCode: 'MED006', productName: 'Disprin 300mg', price: 45.00, stock: 500, tax: 0, packQty: 10, generic: 'Aspirin', manufacturer: 'Reckitt', tradePercent: 18 },
  { productCode: 'MED007', productName: 'Amoxil 500mg Cap', price: 320.00, stock: 90, tax: 0, packQty: 12, generic: 'Amoxicillin', manufacturer: 'GSK Pakistan', tradePercent: 14 },
  { productCode: 'MED008', productName: 'Ponstan Forte 500mg', price: 180.00, stock: 250, tax: 0, packQty: 20, generic: 'Mefenamic Acid', manufacturer: 'Pfizer', tradePercent: 12 },
  { productCode: 'MED009', productName: 'Calpol 120mg/5ml', price: 210.00, stock: 60, tax: 0, packQty: 1, generic: 'Paracetamol', manufacturer: 'GSK Pakistan', tradePercent: 14.5 },
  { productCode: 'MED010', productName: 'Entamizole DS', price: 75.00, stock: 180, tax: 0, packQty: 10, generic: 'Metronidazole+Diloxanide', manufacturer: 'Searle', tradePercent: 16 },
  { productCode: 'MED011', productName: 'Nexium 40mg', price: 450.00, stock: 70, tax: 0, packQty: 14, generic: 'Esomeprazole', manufacturer: 'AstraZeneca', tradePercent: 10 },
  { productCode: 'MED012', productName: 'Arinac Forte', price: 160.00, stock: 400, tax: 0, packQty: 10, generic: 'Ibuprofen+Pseudoephedrine', manufacturer: 'Abbott', tradePercent: 15 },
  { productCode: 'MED013', productName: 'Rigix 10mg', price: 135.00, stock: 220, tax: 0, packQty: 10, generic: 'Cetirizine', manufacturer: 'Getz Pharma', tradePercent: 13 },
  { productCode: 'MED014', productName: 'Novaclav 625mg', price: 780.00, stock: 55, tax: 0, packQty: 6, generic: 'Amoxicillin+Clavulanate', manufacturer: 'Sami Pharma', tradePercent: 12 },
  { productCode: 'MED015', productName: 'Zantac 150mg', price: 195.00, stock: 160, tax: 0, packQty: 20, generic: 'Ranitidine', manufacturer: 'GSK Pakistan', tradePercent: 14 },
  { productCode: 'MED016', productName: 'Co-Amoxiclav 228mg Syp', price: 380.00, stock: 40, tax: 0, packQty: 1, generic: 'Amoxicillin+Clavulanate', manufacturer: 'Various', tradePercent: 12 },
  { productCode: 'MED017', productName: 'Voltral 50mg', price: 110.00, stock: 190, tax: 0, packQty: 20, generic: 'Diclofenac', manufacturer: 'Novartis', tradePercent: 15 },
  { productCode: 'MED018', productName: 'Motilium 10mg', price: 145.00, stock: 175, tax: 0, packQty: 30, generic: 'Domperidone', manufacturer: 'Janssen', tradePercent: 12 },
  { productCode: 'MED019', productName: 'Septran DS', price: 85.00, stock: 130, tax: 0, packQty: 10, generic: 'Co-trimoxazole', manufacturer: 'GSK Pakistan', tradePercent: 16 },
  { productCode: 'MED020', productName: 'Ventolin Inhaler', price: 520.00, stock: 35, tax: 0, packQty: 1, generic: 'Salbutamol', manufacturer: 'GSK Pakistan', tradePercent: 10 },
  { productCode: 'MED021', productName: 'Paracetamol 500mg (Local)', price: 50.00, stock: 400, tax: 0, packQty: 10, generic: 'Paracetamol', manufacturer: 'Highnoon', tradePercent: 20 },
  { productCode: 'MED022', productName: 'Tylenol 500mg', price: 180.00, stock: 0, tax: 0, packQty: 10, generic: 'Paracetamol', manufacturer: 'Johnson & Johnson', tradePercent: 12 },
];

interface HeldCart {
  cartItems: CartItem[];
  customer: string;
  comments: string;
  receiptNo: string;
  activeRow: number;
}

interface PharmacyPOSProps {
  initialMode?: 'POS' | 'GRN';
}

const PharmacyPOS: React.FC<PharmacyPOSProps> = ({ initialMode = 'POS' }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [activeRow, setActiveRow] = useState<number>(-1);
  const [popupMode, setPopupMode] = useState<PopupMode | null>(null);
  const [holdMode, setHoldMode] = useState(true);
  const [pictureMode, setPictureMode] = useState(false);
  const [currentView, setCurrentView] = useState<'POS' | 'GRN'>(initialMode);
  const [purchaseDropdownOpen, setPurchaseDropdownOpen] = useState(false);

  /* ───── GRN state ───── */
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  const [grnSupplier, setGrnSupplier] = useState('');
  const [grnInvoiceNo, setGrnInvoiceNo] = useState('290');
  const [grnInvoiceAmount, setGrnInvoiceAmount] = useState('');
  const [grnPurchaseTax, setGrnPurchaseTax] = useState('');
  const [grnBatchNo, setGrnBatchNo] = useState('290');
  const [grnDueDate, setGrnDueDate] = useState(today);
  const [grnLoadingExpense, setGrnLoadingExpense] = useState('');
  const [grnAdjAmountFinal, setGrnAdjAmountFinal] = useState('');
  const [grnDate, setGrnDate] = useState(today);
  const [grnPayMode, setGrnPayMode] = useState<'Cash' | 'Credit'>('Cash');
  const [grnFreightExpense, setGrnFreightExpense] = useState('');
  const [grnAdvanceTax, setGrnAdvanceTax] = useState('');
  const [grnAdvTaxMode, setGrnAdvTaxMode] = useState<'Percentage' | 'Value'>('Percentage');
  const [grnBillNo, setGrnBillNo] = useState('');
  const [grnOtherExpense, setGrnOtherExpense] = useState('');
  const [grnAdvanceTaxPct, setGrnAdvanceTaxPct] = useState('');
  const [grnBillDate, setGrnBillDate] = useState(today);
  const [grnAdjAmount, setGrnAdjAmount] = useState('');
  const [grnComments, setGrnComments] = useState('');
  const [grnPurchaseOrder, setGrnPurchaseOrder] = useState('');
  const [grnTitle, setGrnTitle] = useState('Goods Receipt Notes');
  const [grnHoldProductHelp, setGrnHoldProductHelp] = useState(false);
  const [grnKeepFocus, setGrnKeepFocus] = useState(false);
  const [grnShowProductDetail, setGrnShowProductDetail] = useState(true);
  const [grnShowPOHistory, setGrnShowPOHistory] = useState(false);
  const [grnShowFDC, setGrnShowFDC] = useState(false);
  const [grnShowDiscSalesTax, setGrnShowDiscSalesTax] = useState(false);
  const [grnShowConvDetail, setGrnShowConvDetail] = useState(true);
  const [grnShowMarginCol, setGrnShowMarginCol] = useState(true);
  const [grnPrintRetail, setGrnPrintRetail] = useState(false);
  const [grnPrintInSeq, setGrnPrintInSeq] = useState(false);
  const [grnPrintPreview, setGrnPrintPreview] = useState(true);
  const [grnTemplateMode, setGrnTemplateMode] = useState<'Standard' | 'Custom'>('Standard');
  const [grnExp, setGrnExp] = useState(true);

  /* ───── GRN: Apply Purchase Tax (distributes across cart) ───── */
  const applyPurchaseTax = useCallback(() => {
    const tax = parseFloat(grnPurchaseTax) || 0;
    if (tax <= 0 || cartItems.length === 0) return;
    const totalQty = cartItems.reduce((s, i) => s + i.qty, 0);
    if (totalQty === 0) return;
    const taxPerUnit = tax / totalQty;
    setCartItems((prev) =>
      prev.map((it) => {
        const newCP = it.costPrice + taxPerUnit;
        const margin = (it.rate - it.uDiscount - newCP) * it.qty;
        const marginPct = newCP > 0 ? ((it.rate - it.uDiscount - newCP) / newCP) * 100 : 0;
        return { ...it, costPrice: +newCP.toFixed(4), margin, marginPct };
      })
    );
    setToast({ msg: `Purchase tax ${tax.toFixed(2)} distributed across ${totalQty} units`, type: 'success' });
  }, [grnPurchaseTax, cartItems]);

  /* ───── GRN: Apply Discount (subtracts from cart total) ───── */
  const applyDiscount = useCallback(() => {
    const disc = parseFloat(grnAdjAmount) || parseFloat(grnAdjAmountFinal) || 0;
    if (disc <= 0 || cartItems.length === 0) return;
    const totalQty = cartItems.reduce((s, i) => s + i.qty, 0);
    if (totalQty === 0) return;
    const discPerUnit = disc / totalQty;
    setCartItems((prev) =>
      prev.map((it) => {
        const newCP = Math.max(0, it.costPrice - discPerUnit);
        const margin = (it.rate - it.uDiscount - newCP) * it.qty;
        const marginPct = newCP > 0 ? ((it.rate - it.uDiscount - newCP) / newCP) * 100 : 0;
        return { ...it, costPrice: +newCP.toFixed(4), margin, marginPct };
      })
    );
    setToast({ msg: `Discount ${disc.toFixed(2)} applied`, type: 'success' });
  }, [grnAdjAmount, grnAdjAmountFinal, cartItems]);

  /* ───── GRN: Save validation + open dialog ───── */
  const triggerGrnSave = useCallback(() => {
    if (currentView !== 'GRN') return;
    if (!grnSupplier) {
      setToast({ msg: 'Supplier is required', type: 'error' });
      return;
    }
    if (cartItems.length === 0) {
      setToast({ msg: 'Add at least one item', type: 'error' });
      return;
    }
    const missingBatch = cartItems.find((i) => !i.batchNo);
    if (missingBatch) {
      setToast({ msg: `Batch No required for ${missingBatch.productName}`, type: 'error' });
      return;
    }
    const missingExpiry = cartItems.find((i) => !i.expiryDate);
    if (missingExpiry) {
      setToast({ msg: `Expiry Date required for ${missingExpiry.productName}`, type: 'error' });
      return;
    }
    setDialogFocus('yes');
    setSaveDialogOpen(true);
  }, [currentView, grnSupplier, cartItems]);

  /* ───── Live inventory from backend (falls back to SAMPLE_INVENTORY) ───── */
  const [inventory, setInventory] = useState<InventoryItem[]>(SAMPLE_INVENTORY);
  const [backendOk, setBackendOk] = useState<boolean>(false);
  useEffect(() => {
    let alive = true;
    posApi.searchProducts('', 500)
      .then((r) => {
        if (!alive) return;
        const mapped: InventoryItem[] = (r.products || []).map((p) => ({
          productCode: p.product_code,
          productName: p.product_name,
          price: Number(p.sale_price) || 0,
          stock: Number(p.stock) || 0,
          tax: Number(p.tax_pct) || 0,
          packQty: Number(p.pack_size) || 1,
          generic: p.generic || '',
          manufacturer: p.manufacturer || '',
          tradePercent: 0,
        }));
        if (mapped.length > 0) {
          setInventory(mapped);
          setBackendOk(true);
        }
      })
      .catch(() => { /* offline → keep SAMPLE_INVENTORY */ });
    return () => { alive = false; };
  }, []);

  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Credit' | 'Card'>('Cash');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [comments, setComments] = useState('');
  const [salesperson, setSalesperson] = useState('Admin');
  const [customer, setCustomer] = useState('Walk-in Customer');
  const [receiptNo, setReceiptNo] = useState('INV-00001');
  const [receiptDiscount, setReceiptDiscount] = useState(0);
  const [receiptDiscChecked, setReceiptDiscChecked] = useState(true);
  const [adjustment, setAdjustment] = useState(0);
  const [salesTax, setSalesTax] = useState(0);
  const [printReceipt, setPrintReceipt] = useState(true);
  const [numCopies, setNumCopies] = useState(1);
  const [clock, setClock] = useState(new Date());
  const [searchReceiptOpen, setSearchReceiptOpen] = useState(false);
  const [returnReceiptOpen, setReturnReceiptOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [activeCol, setActiveCol] = useState(0);
  const editRef = useRef<HTMLInputElement>(null);
  const [savedInvoices, setSavedInvoices] = useState<Invoice[]>([]);
  const [nextReceiptNum, setNextReceiptNum] = useState(5033);
  const skuRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);

  // ──── Multi-cart hold system ────
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [activeCartIdx, setActiveCartIdx] = useState<number>(-1); // -1 = current fresh cart

  const holdCurrentCart = useCallback(() => {
    if (cartItems.length === 0) return;
    const held: HeldCart = { cartItems, customer, comments, receiptNo, activeRow };
    setHeldCarts((prev) => [...prev, held]);
    // Reset to fresh cart
    setCartItems([]);
    setCustomer('Walk-in Customer');
    setComments('');
    setReceiptNo('INV-00001');
    setActiveRow(-1);
    setEditMode(false);
    setActiveCartIdx(-1);
  }, [cartItems, customer, comments, receiptNo, activeRow]);

  const switchToHeldCart = useCallback((idx: number) => {
    if (idx < 0 || idx >= heldCarts.length) return;
    // Save current cart back if it has items
    const currentHeld: HeldCart = { cartItems, customer, comments, receiptNo, activeRow };
    const updatedHeld = [...heldCarts];

    if (activeCartIdx >= 0 && activeCartIdx < updatedHeld.length) {
      // We're currently viewing a held cart — update it in place
      updatedHeld[activeCartIdx] = currentHeld;
    } else if (cartItems.length > 0) {
      // We're on fresh cart with items — hold it
      updatedHeld.push(currentHeld);
    }

    // Load the target held cart
    const target = updatedHeld[idx];
    setCartItems(target.cartItems);
    setCustomer(target.customer);
    setComments(target.comments);
    setReceiptNo(target.receiptNo);
    setActiveRow(target.activeRow);
    setEditMode(false);

    // Remove loaded cart from held list
    const newHeld = updatedHeld.filter((_, i) => i !== idx);
    setHeldCarts(newHeld);
    setActiveCartIdx(-1);
  }, [heldCarts, cartItems, customer, comments, receiptNo, activeRow, activeCartIdx]);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const dateStr = clock.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  const timeStr = clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).toUpperCase();

  const grossTotal = cartItems.reduce((s, i) => s + i.total, 0);
  const customerDiscount = cartItems.reduce((s, i) => s + i.discount, 0);
  const netGross = grossTotal - (receiptDiscChecked ? receiptDiscount : 0);
  const netTotal = netGross + adjustment + salesTax;
  const change = cashReceived ? parseFloat(cashReceived) - netTotal : 0;
  const totalQty = cartItems.reduce((s, i) => s + i.qty, 0);
  const totalUDisc = cartItems.reduce((s, i) => s + i.uDiscount, 0);
  const totalDisc = cartItems.reduce((s, i) => s + i.discount, 0);
  const totalMargin = cartItems.reduce((s, i) => s + i.margin, 0);

  /* ──── Recalculate derived fields from uDiscount% ──── */
  const recalcItem = (item: CartItem): CartItem => {
    const discountPerUnit = item.rate * (item.uDiscount / 100);
    const sellingPerUnit = item.rate - discountPerUnit;
    const discount = discountPerUnit * item.qty;
    const marginPerUnit = sellingPerUnit - item.costPrice;
    const marginPct = item.costPrice > 0 ? (marginPerUnit / item.costPrice) * 100 : 0;
    const total = sellingPerUnit * item.qty;
    return { ...item, discount, margin: marginPerUnit * item.qty, marginPct, total };
  };

  const addToCart = useCallback(
    (item: InventoryItem, qty: number) => {
      setCartItems((prev) => {
        const existingIdx = prev.findIndex((c) => c.productCode === item.productCode && !c.isReturn);
        if (existingIdx >= 0) {
          // Same product — increase qty and recalculate
          const updated = { ...prev[existingIdx], qty: prev[existingIdx].qty + qty };
          const recalced = recalcItem(updated);
          const next = prev.map((c, i) => (i === existingIdx ? recalced : c));
          setActiveRow(existingIdx);
          return next;
        }
        // New product
        const sr = prev.length + 1;
        const costPrice = item.price * (1 - item.tradePercent / 100);
        const marginPerUnit = item.price - costPrice;
        const marginPct = costPrice > 0 ? (marginPerUnit / costPrice) * 100 : 0;
        const newItem: CartItem = {
          sr,
          productCode: item.productCode,
          productName: item.productName,
          rate: item.price,
          costPrice,
          qty,
          uDiscount: 0,
          discount: 0,
          margin: marginPerUnit * qty,
          marginPct,
          total: item.price * qty,
        };
        setActiveRow(prev.length);
        return [...prev, newItem];
      });
    },
    []
  );

  const removeFromCart = useCallback((index: number) => {
    setCartItems((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.map((item, i) => ({ ...item, sr: i + 1 }));
    });
  }, []);

  const [marginWarning, setMarginWarning] = useState<{ index: number; field: keyof CartItem; value: number } | null>(null);
  const [marginDialogFocus, setMarginDialogFocus] = useState<'yes' | 'no'>('yes');

  /* ──── Keyboard nav for margin warning dialog ──── */
  useEffect(() => {
    if (!marginWarning) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setMarginDialogFocus((f) => (f === 'yes' ? 'no' : 'yes'));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (marginDialogFocus === 'yes') {
          setMarginWarning(null);
        } else {
          setCartItems((prev) =>
            prev.map((item, i) => {
              if (i !== marginWarning.index) return item;
              return recalcItem({ ...item, uDiscount: 0 });
            })
          );
          setMarginWarning(null);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setMarginWarning(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [marginWarning, marginDialogFocus]);

  const updateCartItem = useCallback((index: number, field: keyof CartItem, value: number) => {
    setCartItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const updated = { ...item, [field]: value };
        return recalcItem(updated);
      })
    );

    // Check for negative margin after update
    setTimeout(() => {
      setCartItems((prev) => {
        const item = prev[index];
        if (item && item.margin < 0 && (field === 'uDiscount' || field === 'rate' || field === 'qty')) {
          setMarginWarning({ index, field, value });
        }
        return prev;
      });
    }, 50);
  }, []);

  const openPopupF4 = useCallback(() => {
    setPopupMode({ type: 'f4', title: 'Product Code Help — Sales History Search [F4]' });
  }, []);

  const openPopupF1 = useCallback(() => {
    setPopupMode({ type: 'f1', title: 'Product Code Help — Full Inventory [F1]' });
  }, []);

  const handlePopupSelect = useCallback(
    (item: InventoryItem, qty: number) => {
      addToCart(item, qty);
    },
    [addToCart]
  );

  const handlePopupClose = useCallback(() => {
    setPopupMode(null);
    setTimeout(() => skuRef.current?.focus(), 50);
  }, []);

  const [receiptData, setReceiptData] = useState<Invoice | null>(null);
  const [dialogFocus, setDialogFocus] = useState<'yes' | 'no'>('yes');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  /* ──── Toast auto-dismiss ──── */
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  /* ──── Ctrl+S save handler ──── */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        if (cartItems.length > 0) {
          setDialogFocus('yes');
          setSaveDialogOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cartItems.length]);

  const handleSaveYes = useCallback(async (forceNegMargin = false) => {
    const now = new Date();
    const saleDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')
      + ' ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).toUpperCase();

    // ---------- POS view → POST sale ----------
    if (currentView === 'POS') {
      let serverReceiptNo: string | null = null;

      if (backendOk) {
        try {
          const res = await posApi.createSale({
            customer_name: customer,
            salesperson,
            payment_mode: paymentMode,
            receipt_disc: receiptDiscChecked ? receiptDiscount : 0,
            adjustment,
            sales_tax: salesTax,
            cash_received: parseFloat(cashReceived) || 0,
            comments,
            force_negative_margin: forceNegMargin,
            items: cartItems.map((it) => ({
              product_code: it.productCode,
              qty: it.qty,
              rate: it.rate,
              u_discount: it.uDiscount,
              is_return: !!it.isReturn,
            })),
          });
          serverReceiptNo = res.receipt_no;
        } catch (err: any) {
          if (err?.status === 422 && err?.data?.negative_margin) {
            const offending = (err.data.items || []).map((i: any) => i.product_name).join(', ');
            const ok = window.confirm(
              `Negative margin for: ${offending}\n\nDo you want to continue anyway?`
            );
            if (!ok) { setSaveDialogOpen(false); return; }
            return handleSaveYes(true);   // retry with override
          }
          if (err?.status === 409) {
            setToast({ msg: err.message, type: 'error' });
            setSaveDialogOpen(false);
            return;
          }
          setToast({ msg: `Backend error: ${err.message || 'Unknown'}`, type: 'error' });
          // Fall through to local save
        }
      }

      const newInvoice: Invoice = {
        receiptNo: nextReceiptNum,
        customerName: customer === 'Walk-in Customer' ? '' : customer,
        salesperson,
        saleDate,
        netTotal,
        qty: cartItems.reduce((s, i) => s + i.qty, 0),
        posCode: '01',
        items: cartItems.map((item) => ({
          productCode: item.productCode,
          productName: item.productName,
          rate: item.rate,
          qty: item.qty,
          discount: item.discount,
          total: item.total,
        })),
      };
      setSavedInvoices((prev) => [newInvoice, ...prev]);
      setNextReceiptNum((n) => n + 1);
      if (printReceipt) setReceiptData(newInvoice);
      const msg = serverReceiptNo
        ? `Saved as ${serverReceiptNo} ✓`
        : `Receipt #${nextReceiptNum} saved (offline)`;
      if (!printReceipt) setToast({ msg, type: 'success' });
    }

    // ---------- GRN view → POST purchase ----------
    if (currentView === 'GRN' && backendOk) {
      try {
        const res = await posApi.createPurchase({
          supplier_name: grnSupplier,
          invoice_no: grnInvoiceNo,
          bill_no: grnBillNo,
          purchase_date: grnDate,
          due_date: grnDueDate,
          bill_date: grnBillDate,
          purchase_tax: parseFloat(grnPurchaseTax) || 0,
          loading_expense: parseFloat(grnLoadingExpense) || 0,
          freight_expense: parseFloat(grnFreightExpense) || 0,
          other_expense: parseFloat(grnOtherExpense) || 0,
          advance_tax: parseFloat(grnAdvanceTax) || 0,
          adjustment: parseFloat(grnAdjAmount) || 0,
          payment_mode: grnPayMode,
          comments: grnComments,
          items: cartItems.map((it) => ({
            product_code: it.productCode,
            product_name: it.productName,
            unit: it.unit || 'Tab',
            pack_size: it.pack || 1,
            cost_price: it.costPrice,
            sale_price: it.rate,
            margin_pct: it.marginPct,
            qty: it.qty,
            batch_no: it.batchNo || '',
            expiry_date: it.expiryDate || '',
            comment: it.comment || '',
          })),
        });
        setToast({ msg: `GRN ${res.grn_no} saved ✓`, type: 'success' });
        // Refresh inventory after a GRN
        posApi.searchProducts('', 500).then((r) => {
          setInventory((r.products || []).map((p) => ({
            productCode: p.product_code, productName: p.product_name,
            price: Number(p.sale_price) || 0, stock: Number(p.stock) || 0,
            tax: Number(p.tax_pct) || 0, packQty: Number(p.pack_size) || 1,
            generic: p.generic || '', manufacturer: p.manufacturer || '', tradePercent: 0,
          })));
        }).catch(() => {});
      } catch (err: any) {
        setToast({ msg: `GRN failed: ${err.message || 'Unknown'}`, type: 'error' });
      }
    }

    // Clear cart
    setCartItems([]);
    setActiveRow(-1);
    setCashReceived('');
    setComments('');
    setReceiptDiscount(0);
    setAdjustment(0);
    setSalesTax(0);
    setSaveDialogOpen(false);
  }, [
    cartItems, customer, salesperson, netTotal, nextReceiptNum, printReceipt,
    backendOk, paymentMode, receiptDiscChecked, receiptDiscount, adjustment,
    salesTax, cashReceived, comments, currentView,
    grnSupplier, grnInvoiceNo, grnBillNo, grnDate, grnDueDate, grnBillDate,
    grnPurchaseTax, grnLoadingExpense, grnFreightExpense, grnOtherExpense,
    grnAdvanceTax, grnAdjAmount, grnPayMode, grnComments,
  ]);

  const handleSaveNo = useCallback(() => {
    setSaveDialogOpen(false);
  }, []);

  /* ──── Keyboard nav for save dialog ──── */
  useEffect(() => {
    if (!saveDialogOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setDialogFocus((f) => (f === 'yes' ? 'no' : 'yes'));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (dialogFocus === 'yes') handleSaveYes();
        else handleSaveNo();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleSaveNo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [saveDialogOpen, dialogFocus, handleSaveYes, handleSaveNo]);

  /* ──── Print via Flask backend (direct thermal) ──── */
  useEffect(() => {
    if (receiptData) {
      fetch('http://127.0.0.1:5000/api/print-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptNo: receiptData.receiptNo,
          customerName: receiptData.customerName,
          salesperson: receiptData.salesperson,
          saleDate: receiptData.saleDate,
          netTotal: receiptData.netTotal,
          qty: receiptData.qty,
          paymentMode: paymentMode,
          items: receiptData.items,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.success) {
            setToast({ msg: `Receipt #${receiptData.receiptNo} saved & sent to printer!`, type: 'success' });
          } else {
            setToast({ msg: `Saved but print failed: ${d.error}`, type: 'error' });
          }
        })
        .catch(() => {
          setToast({ msg: `Receipt #${receiptData.receiptNo} saved! (Printer not connected)`, type: 'error' });
        })
        .finally(() => setReceiptData(null));
    }
  }, [receiptData, paymentMode]);

  const handleLoadReceipt = useCallback((invoice: Invoice) => {
    const loaded: CartItem[] = invoice.items.map((item, i) => ({
      sr: i + 1,
      productCode: item.productCode,
      productName: item.productName,
      rate: item.rate,
      costPrice: item.rate * 0.85,
      qty: item.qty,
      uDiscount: 0,
      discount: item.discount,
      margin: 0,
      marginPct: 0,
      total: item.total,
    }));
    setCartItems(loaded);
    setActiveRow(0);
    setSearchReceiptOpen(false);
  }, []);

  const EDIT_COLS: (keyof CartItem)[] = currentView === 'GRN'
    ? ['costPrice', 'qty', 'pack']
    : ['rate', 'qty', 'uDiscount'];
  const EDIT_COL_LABELS = currentView === 'GRN'
    ? ['Cost', 'Qty', 'Pack']
    : ['Rate', 'Qty', 'U Disc'];

  /* ──── Cart keyboard navigation ──── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (saveDialogOpen || searchReceiptOpen || popupMode) return;
      if (cartItems.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveRow((r) => Math.min(r + 1, cartItems.length - 1));
        if (!editMode) setEditMode(false);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveRow((r) => Math.max(r - 1, 0));
        if (!editMode) setEditMode(false);
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (activeRow >= 0) {
          setEditMode(true);
          setActiveCol(1); // start at Qty
          setTimeout(() => editRef.current?.focus(), 50);
        }
      } else if (editMode && e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveCol((c) => Math.min(c + 1, EDIT_COLS.length - 1));
        setTimeout(() => editRef.current?.focus(), 50);
      } else if (editMode && e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveCol((c) => Math.max(c - 1, 0));
        setTimeout(() => editRef.current?.focus(), 50);
      } else if (editMode && e.key === 'Enter') {
        e.preventDefault();
        setEditMode(false);
      } else if (editMode && e.key === 'Escape') {
        e.preventDefault();
        setEditMode(false);
      } else if (e.key === 'Delete' && !editMode && activeRow >= 0) {
        e.preventDefault();
        removeFromCart(activeRow);
        setActiveRow((r) => Math.min(r, cartItems.length - 2));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cartItems.length, activeRow, editMode, saveDialogOpen, searchReceiptOpen, popupMode]);

  useEffect(() => {
    if (editMode) {
      setTimeout(() => editRef.current?.select(), 50);
    }
  }, [editMode, activeCol]);

  const handleSkuKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'F4') {
      e.preventDefault();
      e.stopPropagation();
      openPopupF4();
    } else if (e.key === 'F1') {
      e.preventDefault();
      e.stopPropagation();
      openPopupF1();
    }
  };

  /* ------- candela colors ------- */
  const cBg = '#d4e6f1';
  const cHeader = '#1a5276';
  const cTableHead = '#c8dce8';
  const cTableHeadText = '#000';
  const cYellow = '#e8e466';
  const cBorder = '#8ab';

  return (
    <div className="flex-1 flex flex-col select-none overflow-hidden" style={{ fontSize: '11px', background: cBg }}>

      {/* ======== ROW 1: HEADER ======== */}
      <div className="px-3 py-[2px] border-b flex items-center justify-between" style={{ borderColor: cBorder, background: cBg }}>
        <span className="text-[16px] font-black italic tracking-wide" style={{ color: cHeader }}>
          AHMAD WELLNESS PHARMACY
        </span>

        {/* Purchase Dropdown */}
        <div className="relative z-[1000]">
          <button
            className="h-[22px] px-3 text-[10px] font-bold border flex items-center gap-1"
            style={{ background: '#2980b9', color: '#fff', borderColor: '#1a6fa0' }}
            onClick={() => setPurchaseDropdownOpen(!purchaseDropdownOpen)}
          >
            Purchase ▾
          </button>
          {purchaseDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 bg-white border border-[#999] shadow-lg z-[1001] min-w-[120px]">
              <button
                className="w-full text-left px-3 py-1 text-[10px] hover:bg-[#e8f4f8]"
                onClick={() => { setCurrentView('POS'); setPurchaseDropdownOpen(false); }}
              >
                POS (Sales)
              </button>
              <button
                className="w-full text-left px-3 py-1 text-[10px] hover:bg-[#e8f4f8]"
                onClick={() => { setCurrentView('GRN'); setPurchaseDropdownOpen(false); }}
              >
                GRN (Purchase)
              </button>
            </div>
          )}
        </div>
      </div>

      {currentView === 'POS' ? (
        <>
          {/* ======== ROW 2: Salesperson / Customer / Credit ======== */}
          <div className="flex items-center gap-2 px-2 py-[2px] border-b" style={{ borderColor: cBorder, background: cBg }}>
            <span className="text-[10px] font-semibold" style={{ color: '#333' }}>Salesperson</span>
            <input type="text" value={salesperson} onChange={(e) => setSalesperson(e.target.value)}
              className="w-24 h-[20px] text-[10px] px-1" />
            <span className="text-[10px] font-semibold ml-2" style={{ color: '#333' }}>Customer/Member</span>
            <input type="text" value={customer} onChange={(e) => setCustomer(e.target.value)}
              className="w-32 h-[20px] text-[10px] px-1" />
            <span className="text-[14px] cursor-pointer text-[#2980b9]">📋</span>
            <span className="text-[14px] cursor-pointer text-[#27ae60]">🔄</span>
            <input type="text" className="flex-1 h-[20px] text-[10px] px-1 mx-2" />
            <span className="text-[10px] font-semibold" style={{ color: '#333' }}>Credit Limit</span>
            <input type="text" value="0.00" readOnly className="w-14 h-[20px] text-[10px] px-1 text-right bg-[#eee]" />
            <span className="text-[10px] font-semibold" style={{ color: '#333' }}>Receivable</span>
            <input type="text" value="0.00" readOnly className="w-14 h-[20px] text-[10px] px-1 text-right bg-[#eee]" />
          </div>

          {/* ======== ROW 3: SKU / Hold / Return / Receipt / Date / Time ======== */}
          <div className="flex items-center gap-2 px-2 py-[2px] border-b" style={{ borderColor: cBorder, background: cBg }}>
            <span className="text-[10px] font-semibold" style={{ color: '#333' }}>Qty/Product (SKU)</span>
            <input ref={qtyRef} type="text" defaultValue="1" className="w-8 h-[20px] text-[10px] px-1 text-center" />
            <input ref={skuRef} type="text" className="w-44 h-[20px] text-[10px] px-1"
              placeholder="Press F4 to search" onKeyDown={handleSkuKeyDown} />
            <label className="flex items-center gap-1 text-[10px] cursor-pointer">
              <input type="checkbox" checked={holdMode} onChange={(e) => setHoldMode(e.target.checked)} className="w-3 h-3" />
              <span className="font-semibold">Hold (F4)</span>
            </label>
            <label className="flex items-center gap-1 text-[10px] cursor-pointer">
              <input type="checkbox" checked={pictureMode} onChange={(e) => setPictureMode(e.target.checked)} className="w-3 h-3" />
              <span className="font-semibold">Picture</span>
            </label>

            <button
              className="h-[20px] px-2 text-[10px] font-bold border"
              style={{ background: '#e74c3c', color: '#fff', borderColor: '#c0392b' }}
              onClick={() => setReturnReceiptOpen(true)}
            >
              ↩ Return
            </button>
            <button className="h-[20px] px-2 text-[10px] font-bold border" style={{ background: '#dce6f0', borderColor: '#999' }}>Reason</button>
            <div className="flex-1" />
            <span className="text-[10px] font-semibold">Receipt #</span>
            <input type="text" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)}
              className="w-20 h-[20px] text-[10px] px-1" />
            <span className="text-[10px] font-semibold">Date/Time</span>
            <div className="relative inline-flex items-center">
              <input type="text" value={dateStr} readOnly className="w-[88px] h-[20px] text-[10px] px-1 pr-4 bg-[#eee]" />
              <span className="absolute right-1 text-[8px] text-[#666] pointer-events-none">▾</span>
            </div>
            <div className="relative inline-flex items-center">
              <input type="text" value={timeStr} readOnly className="w-[82px] h-[20px] text-[10px] px-1 pr-4 bg-[#eee]" />
              <span className="absolute right-1 text-[8px] text-[#666] pointer-events-none">▾</span>
            </div>
            <button onClick={openPopupF4} className="w-[22px] h-[22px] rounded-full text-white text-[12px] flex items-center justify-center"
              style={{ background: '#2980b9' }} title="Search (F4)">≡</button>
          </div>

          {/* ======== MAIN AREA: TABLE + RIGHT PANEL ======== */}
          <div className="flex-1 flex overflow-hidden">

        {/* ---- PRODUCT TABLE ---- */}
        <div className="flex-1 flex flex-col overflow-hidden border-r" style={{ borderColor: cBorder }}>
          <div className="flex-1 overflow-auto">
            <table className="w-full text-[10px]">
              <thead>
                <tr style={{ background: cTableHead, color: cTableHeadText }}>
                  <th className="w-8 px-1 py-[3px] text-center border border-[#9ab]">Sr #</th>
                  <th className="w-20 px-1 py-[3px] border border-[#9ab]">Product Code</th>
                  <th className="px-1 py-[3px] border border-[#9ab]">Product Name</th>
                  <th className="w-14 px-1 py-[3px] text-right border border-[#9ab]">Rate</th>
                  <th className="w-10 px-1 py-[3px] text-center border border-[#9ab]">Qty</th>
                  <th className="w-12 px-1 py-[3px] text-right border border-[#9ab]">U Disc</th>
                  <th className="w-14 px-1 py-[3px] text-right border border-[#9ab]">Discount</th>
                  <th className="w-14 px-1 py-[3px] text-right border border-[#9ab]">Margin</th>
                  <th className="w-12 px-1 py-[3px] text-right border border-[#9ab]">Margin %</th>
                  <th className="w-16 px-1 py-[3px] text-right border border-[#9ab]">Total</th>
                  <th className="w-10 px-1 py-[3px] text-center border border-[#9ab]">Delete</th>
                </tr>
              </thead>
              <tbody>
                {cartItems.length === 0 ? (
                  <tr><td colSpan={11} className="h-full bg-white">&nbsp;</td></tr>
                ) : (
                  cartItems.map((item, idx) => {
                    const isActive = idx === activeRow;
                    const isRet = !!item.isReturn;
                    const rowBg = isActive ? '#0078d7' : isRet ? '#fde8e8' : idx % 2 === 0 ? '#fff' : '#f0f7f0';
                    const rowColor = isActive ? '#fff' : isRet ? '#c0392b' : '#000';
                    const cellBorder = isActive ? '#005a9e' : isRet ? '#e8b4b4' : '#cdc';
                    const negMargin = item.margin < 0;

                    const renderEditableCell = (field: keyof CartItem, colIdx: number, width: string, align: 'text-center' | 'text-right') => {
                      const isEditing = isActive && editMode && activeCol === colIdx;
                      const val = item[field] as number;

                      if (isEditing) {
                        return (
                          <input
                            ref={editRef}
                            type="number"
                            autoFocus
                            defaultValue={val}
                            onBlur={(e) => {
                              const v = parseFloat(e.target.value) || 0;
                              if (v !== val) updateCartItem(idx, field, v);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                                if (v !== val) updateCartItem(idx, field, v);
                                setEditMode(false);
                              }
                              if (e.key === 'Escape') { e.preventDefault(); setEditMode(false); }
                              if (e.key === 'ArrowRight') {
                                e.preventDefault(); e.stopPropagation();
                                const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                                if (v !== val) updateCartItem(idx, field, v);
                                setActiveCol((c) => Math.min(c + 1, EDIT_COLS.length - 1));
                              }
                              if (e.key === 'ArrowLeft') {
                                e.preventDefault(); e.stopPropagation();
                                const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                                if (v !== val) updateCartItem(idx, field, v);
                                setActiveCol((c) => Math.max(c - 1, 0));
                              }
                            }}
                            className={`${width} ${align} text-[10px] px-1 border-2 border-[#f39c12] bg-[#fffbe6] text-black font-bold outline-none`}
                            style={{ boxShadow: '0 0 4px #f39c12' }}
                          />
                        );
                      }

                      return (
                        <span
                          className={`${align === 'text-center' ? 'text-center' : 'text-right'} block cursor-pointer`}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setActiveRow(idx);
                            setEditMode(true);
                            setActiveCol(colIdx);
                          }}
                        >
                          {field === 'qty' ? val : val.toFixed(2)}
                        </span>
                      );
                    };

                    return (
                      <tr key={idx}
                        className="cursor-pointer"
                        style={{ background: rowBg, color: rowColor, fontWeight: isActive ? 600 : 400 }}
                        onClick={() => { setActiveRow(idx); if (!editMode) setEditMode(false); }}
                      >
                        <td className="px-1 py-[3px] text-center border" style={{ borderColor: cellBorder }}>{item.sr}</td>
                        <td className="px-1 py-[3px] border" style={{ borderColor: cellBorder }}>{item.productCode}</td>
                        <td className="px-1 py-[3px] border" style={{ borderColor: cellBorder }}>
                          {item.productName}
                          {isRet && <span className="ml-1 px-1 text-[8px] font-bold bg-red-600 text-white rounded-sm">RETURN</span>}
                        </td>
                        <td className="px-1 py-[3px] text-right border" style={{ borderColor: cellBorder }}>
                          {renderEditableCell('rate', 0, 'w-14', 'text-right')}
                        </td>
                        <td className="px-1 py-[3px] text-center border" style={{ borderColor: cellBorder }}>
                          {renderEditableCell('qty', 1, 'w-8', 'text-center')}
                        </td>
                        <td className="px-1 py-[3px] text-right border" style={{ borderColor: cellBorder }}>
                          {renderEditableCell('uDiscount', 2, 'w-10', 'text-right')}
                        </td>
                        <td className="px-1 py-[3px] text-right border" style={{ borderColor: cellBorder }}>{item.discount.toFixed(2)}</td>
                        <td className="px-1 py-[3px] text-right border" style={{ borderColor: cellBorder, color: negMargin ? '#ff4444' : rowColor, fontWeight: negMargin ? 700 : undefined }}>{item.margin.toFixed(2)}</td>
                        <td className="px-1 py-[3px] text-right border" style={{ borderColor: cellBorder, color: negMargin ? '#ff4444' : rowColor }}>{item.marginPct.toFixed(1)}</td>
                        <td className="px-1 py-[3px] text-right border font-bold" style={{ borderColor: cellBorder }}>{item.total.toFixed(2)}</td>
                        <td className="px-1 py-[3px] text-center border" style={{ borderColor: cellBorder }}>
                          <button onClick={(e) => { e.stopPropagation(); removeFromCart(idx); }}
                            className="font-bold" style={{ color: isActive ? '#ffd' : '#e74c3c' }}>✕</button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Yellow summary row */}
          <div className="flex text-[10px] font-bold border-t" style={{ background: cYellow, borderColor: cBorder }}>
            <span className="w-8 px-1 py-[2px] text-center border-r" style={{ borderColor: cBorder }}>{cartItems.length}</span>
            <span className="flex-1" />
            <span className="w-10 px-1 py-[2px] text-center border-l" style={{ borderColor: cBorder }}>{totalQty}</span>
            <span className="w-12 px-1 py-[2px] text-right border-l" style={{ borderColor: cBorder }}>{totalUDisc.toFixed(2)}</span>
            <span className="w-14 px-1 py-[2px] text-right border-l" style={{ borderColor: cBorder }}>{totalDisc.toFixed(2)}</span>
            <span className="w-14 px-1 py-[2px] text-right border-l" style={{ borderColor: cBorder }}>{totalMargin.toFixed(2)}</span>
            <span className="w-12 px-1 py-[2px] border-l" style={{ borderColor: cBorder }} />
            <span className="w-16 px-1 py-[2px] text-right border-l" style={{ borderColor: cBorder }}>{grossTotal.toFixed(2)}</span>
            <span className="w-10 border-l" style={{ borderColor: cBorder }} />
          </div>

          {/* Record nav row */}
          <div className="flex items-center gap-1 px-2 py-[2px] border-t text-[10px]" style={{ borderColor: cBorder, background: '#e8ecf0' }}>
            <span>Record</span>
            <button className="px-1 border border-[#999] bg-white text-[9px]">|◀</button>
            <button className="px-1 border border-[#999] bg-white text-[9px]">◀</button>
            <input type="text" value={cartItems.length > 0 ? activeRow + 1 : 0} readOnly className="w-8 h-[18px] text-center text-[10px] bg-white" />
            <span>Of {cartItems.length}</span>
            <button className="px-1 border border-[#999] bg-white text-[9px]">▶</button>
            <button className="px-1 border border-[#999] bg-white text-[9px]">▶|</button>
          </div>
        </div>

        {/* ---- RIGHT SUMMARY PANEL ---- */}
        <div className="w-[180px] flex flex-col text-[10px] border-l" style={{ borderColor: cBorder, background: cBg }}>
          <div className="flex-1 p-2 space-y-[3px]">
            <div className="flex justify-between">
              <span className="font-semibold">Gross Total</span>
              <input type="text" value={grossTotal.toFixed(2)} readOnly className="w-16 h-[18px] text-right text-[10px] bg-[#eee] px-1" />
            </div>
            <div className="flex justify-between">
              <span>Customer Discount</span>
              <input type="text" value={customerDiscount.toFixed(2)} readOnly className="w-16 h-[18px] text-right text-[10px] bg-[#eee] px-1" />
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-1">Receipt Disc
                <input type="checkbox" checked={receiptDiscChecked} onChange={(e) => setReceiptDiscChecked(e.target.checked)} className="w-3 h-3" />
              </span>
              <input type="number" value={receiptDiscount}
                onChange={(e) => setReceiptDiscount(parseFloat(e.target.value) || 0)}
                className="w-16 h-[18px] text-right text-[10px] px-1" />
            </div>
            <div className="flex justify-between border-t pt-[2px]" style={{ borderColor: cBorder }}>
              <span className="font-semibold">Net Gross Total</span>
              <input type="text" value={netGross.toFixed(2)} readOnly className="w-16 h-[18px] text-right text-[10px] bg-[#eee] px-1" />
            </div>
            <div className="flex justify-between">
              <span>Adjustment</span>
              <input type="number" value={adjustment}
                onChange={(e) => setAdjustment(parseFloat(e.target.value) || 0)}
                className="w-16 h-[18px] text-right text-[10px] px-1" style={{ background: '#fdd' }} />
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-1">Sales Tax
                <span className="text-[11px] text-[#27ae60] cursor-pointer">✓</span>
              </span>
              <input type="number" value={salesTax}
                onChange={(e) => setSalesTax(parseFloat(e.target.value) || 0)}
                className="w-16 h-[18px] text-right text-[10px] px-1" />
            </div>
          </div>
          {/* Net Total big display */}
          <div className="mt-auto p-2 border-t" style={{ borderColor: cBorder }}>
            <div className="text-right">
              <div className="text-[11px] font-bold" style={{ color: cHeader }}>Net Total</div>
              <div className="text-[28px] font-black leading-none" style={{ color: cHeader }}>{netTotal.toFixed(2)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ======== BOTTOM: Payment / Comments / Receipt ======== */}
      <div className="flex items-start gap-2 px-2 py-[1px] border-t text-[9px] leading-tight" style={{ borderColor: cBorder, background: '#dce6f0' }}>
        {/* Payment Mode */}
        <div className="flex flex-col gap-[1px]">
          <span className="font-bold">Payment Mode</span>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-[2px]"><input type="radio" name="pay" checked={paymentMode === 'Cash'} onChange={() => setPaymentMode('Cash')} className="w-[10px] h-[10px]" /><span>Cash</span></label>
            <label className="flex items-center gap-[2px]"><input type="radio" name="pay" checked={paymentMode === 'Credit'} onChange={() => setPaymentMode('Credit')} className="w-[10px] h-[10px]" /><span>Credit</span></label>
          </div>
          <label className="flex items-center gap-[2px]"><input type="radio" name="pay" value="cashcredit" className="w-[10px] h-[10px]" /><span>Cash/Credit Card</span></label>
          <div className="flex items-center gap-1">
            <label className="flex items-center gap-[2px]"><input type="radio" name="pay" checked={paymentMode === 'Card'} onChange={() => setPaymentMode('Card')} className="w-[10px] h-[10px]" /><span>Credit Card</span></label>
            <select className="h-[16px] text-[8px] border border-[#999] bg-white px-1">
              <option>--Select--</option>
            </select>
          </div>
        </div>

        {/* Comments */}
        <div className="flex flex-col flex-1">
          <span className="font-bold">Comments</span>
          <textarea value={comments} onChange={(e) => setComments(e.target.value)}
            className="w-full h-[38px] text-[9px] border border-[#999] p-[2px] resize-none" />
        </div>

        {/* Print Receipt / No of copies */}
        <div className="flex flex-col gap-[1px]">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={printReceipt} onChange={(e) => setPrintReceipt(e.target.checked)} className="w-[10px] h-[10px]" />
            <span className="font-semibold">Print Receipt</span>
          </label>
          <div className="flex items-center gap-1">
            <span>No. of Copies</span>
            <input type="number" value={numCopies} onChange={(e) => setNumCopies(parseInt(e.target.value) || 1)}
              className="w-7 h-[16px] text-center text-[9px]" min={1} />
          </div>
          <button onClick={() => setSearchReceiptOpen(true)} className="px-2 h-[16px] border border-[#2980b9] text-[8px] font-bold"
            style={{ background: '#dce6f0' }}>Search Receipt</button>
        </div>

        {/* Receipt: Cash / Change */}
        <div className="flex flex-col gap-[1px]">
          <span className="font-bold">Receipt</span>
          <div className="flex items-center gap-1">
            <span>Cash</span>
            <button className="px-1 h-[16px] text-[8px] border border-[#999] bg-white">...</button>
            <input type="number" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)}
              className="w-16 h-[16px] text-right text-[9px] px-1" style={{ background: '#c0f0c0' }} />
          </div>
          <div className="flex items-center gap-1">
            <span>Change</span>
            <input type="text" value={change >= 0 ? change.toFixed(2) : '0.00'} readOnly
              className="w-16 h-[16px] text-right text-[9px] px-1 bg-[#eee] font-bold" />
          </div>
        </div>
      </div>
        </>
      ) : (
        // ======== GRN (Goods Receipt Notes) — Candela-style ========
        <>
          {/* Tab strip: GRN | Records */}
          <div className="flex items-end px-1 pt-[2px] border-b" style={{ borderColor: cBorder, background: cBg }}>
            <div className="px-3 py-[2px] text-[10px] font-bold border border-b-0 rounded-t-sm bg-white" style={{ borderColor: cBorder, color: cHeader }}>GRN</div>
            <div className="px-3 py-[2px] text-[10px] font-semibold border border-b-0 rounded-t-sm ml-[2px] bg-[#bfd4e6] cursor-pointer" style={{ borderColor: cBorder, color: '#444' }}>Records</div>
            <div className="flex-1" />
          </div>

          {/* ======== TOP FORM — pixel-tight flex rows ======== */}
          {(() => {
            const lblCls = "w-[80px] text-[10px] text-right pr-1 shrink-0";
            const inpCls = "h-[18px] text-[10px] border border-[#999] bg-white px-1 outline-none";
            const btnCls = "h-[18px] w-[60px] text-[10px] border bg-[#cfd8dc] hover:bg-[#b0bec5] border-[#7f8c8d] shrink-0";
            const ROW = "flex items-center gap-0 py-[1px]";
            return (
              <div className="px-2 py-[2px] border-b" style={{ borderColor: cBorder, background: cBg }}>
                {/* Row 1 */}
                <div className={ROW}>
                  <span className={lblCls}>Supplier</span>
                  <select value={grnSupplier} onChange={(e) => setGrnSupplier(e.target.value)} className={`${inpCls} w-[160px]`}>
                    <option value="">--Select--</option>
                    <option value="WAQAR MEDICINE COMPANY">WAQAR MEDICINE COMPANY</option>
                    <option value="ABC Pharma">ABC Pharma</option>
                    <option value="XYZ Distributors">XYZ Distributors</option>
                  </select>
                  <span className="ml-[2px] text-[12px] cursor-pointer text-[#2980b9]">📋</span>
                  <span className={lblCls + " ml-2"}>Invoice No.</span>
                  <input type="text" value={grnInvoiceNo} onChange={(e) => setGrnInvoiceNo(e.target.value)} className={`${inpCls} w-[80px]`} />
                  <span className={lblCls + " ml-2"}>Invoice Amount</span>
                  <input type="text" value={grnInvoiceAmount} onChange={(e) => setGrnInvoiceAmount(e.target.value)} className={`${inpCls} w-[90px] text-right`} />
                  <span className={lblCls + " ml-2"}>Purchase Tax</span>
                  <input type="text" value={grnPurchaseTax} onChange={(e) => setGrnPurchaseTax(e.target.value)} className={`${inpCls} w-[80px] text-right`} />
                  <button onClick={applyPurchaseTax} className={btnCls + " ml-1"}>Apply PT</button>
                </div>
                {/* Row 2 */}
                <div className={ROW}>
                  <span className={lblCls}>Batch No.</span>
                  <input type="text" value={grnBatchNo} onChange={(e) => setGrnBatchNo(e.target.value)} className={`${inpCls} w-[178px]`} />
                  <span className={lblCls + " ml-2"}>Due Date</span>
                  <input type="text" value={grnDueDate} onChange={(e) => setGrnDueDate(e.target.value)} className={`${inpCls} w-[80px]`} />
                  <span className={lblCls + " ml-2"}>Loading Expense</span>
                  <input type="text" value={grnLoadingExpense} onChange={(e) => setGrnLoadingExpense(e.target.value)} className={`${inpCls} w-[90px] text-right`} />
                  <span className={lblCls + " ml-2"}>Adj. Amount Final</span>
                  <input type="text" value={grnAdjAmountFinal} onChange={(e) => setGrnAdjAmountFinal(e.target.value)} className={`${inpCls} w-[80px] text-right`} />
                  <button onClick={applyDiscount} className={btnCls + " ml-1"}>Apply Disc</button>
                </div>
                {/* Row 3 */}
                <div className={ROW}>
                  <span className={lblCls}>Date</span>
                  <input type="text" value={grnDate} onChange={(e) => setGrnDate(e.target.value)} className={`${inpCls} w-[178px]`} />
                  <span className={lblCls + " ml-2"}>Payment Mode</span>
                  <label className="flex items-center gap-1 text-[10px] mr-2"><input type="radio" checked={grnPayMode === 'Cash'} onChange={() => setGrnPayMode('Cash')} className="w-3 h-3" />Cash</label>
                  <label className="flex items-center gap-1 text-[10px]"><input type="radio" checked={grnPayMode === 'Credit'} onChange={() => setGrnPayMode('Credit')} className="w-3 h-3" />Credit</label>
                  <span className={lblCls + " ml-auto"}>Freight Expense</span>
                  <input type="text" value={grnFreightExpense} onChange={(e) => setGrnFreightExpense(e.target.value)} className={`${inpCls} w-[90px] text-right`} />
                  <span className={lblCls + " ml-2"}>Advance Tax</span>
                  <input type="text" value={grnAdvanceTax} onChange={(e) => setGrnAdvanceTax(e.target.value)} className={`${inpCls} w-[80px] text-right`} />
                  <label className="flex items-center gap-1 text-[10px] ml-1 shrink-0"><input type="radio" checked={grnAdvTaxMode === 'Percentage'} onChange={() => setGrnAdvTaxMode('Percentage')} className="w-3 h-3" />Percentage</label>
                </div>
                {/* Row 4 */}
                <div className={ROW}>
                  <span className={lblCls}>Bill No.</span>
                  <input type="text" value={grnBillNo} onChange={(e) => setGrnBillNo(e.target.value)} className={`${inpCls} w-[178px]`} />
                  <span className={lblCls + " ml-2"}>Comments</span>
                  <textarea value={grnComments} onChange={(e) => setGrnComments(e.target.value)}
                    className="h-[38px] w-[170px] text-[10px] border border-[#999] bg-white px-1 resize-none outline-none" />
                  <span className={lblCls + " ml-auto"}>Other Expense</span>
                  <input type="text" value={grnOtherExpense} onChange={(e) => setGrnOtherExpense(e.target.value)} className={`${inpCls} w-[90px] text-right`} />
                  <span className={lblCls + " ml-2"}>Advance Tax %</span>
                  <input type="text" value={grnAdvanceTaxPct} onChange={(e) => setGrnAdvanceTaxPct(e.target.value)} className={`${inpCls} w-[80px] text-right`} />
                  <label className="flex items-center gap-1 text-[10px] ml-1 shrink-0"><input type="radio" checked={grnAdvTaxMode === 'Value'} onChange={() => setGrnAdvTaxMode('Value')} className="w-3 h-3" />Val</label>
                </div>
                {/* Row 5 */}
                <div className={ROW}>
                  <span className={lblCls}>Bill Date</span>
                  <input type="text" value={grnBillDate} onChange={(e) => setGrnBillDate(e.target.value)} className={`${inpCls} w-[178px]`} />
                  <span className="w-[60px] ml-2" />{/* spacer for Comments column */}
                  <div className="w-[170px]" />
                  <span className={lblCls + " ml-auto"}>Adj. Amount</span>
                  <input type="text" value={grnAdjAmount} onChange={(e) => setGrnAdjAmount(e.target.value)} className={`${inpCls} w-[90px] text-right`} />
                  <button onClick={applyDiscount} className={btnCls + " ml-1"}>Apply Disc</button>
                  <span className={lblCls + " ml-2"}>Total Amount</span>
                  <input type="text" value={grossTotal.toFixed(2)} readOnly className={`${inpCls} w-[90px] text-right font-bold bg-[#eee]`} />
                </div>
              </div>
            );
          })()}

          {/* ======== Product Code / Purchase Order — single compact row ======== */}
          <div className="flex items-center gap-1 px-2 py-[2px] border-b text-[10px]" style={{ borderColor: cBorder, background: cBg }}>
            <span className="text-right pr-1">Product Code</span>
            <input ref={skuRef} type="text" className="h-[18px] w-[160px] text-[10px] border border-[#999] bg-white px-1 outline-none"
              placeholder="Press F4 to search" onKeyDown={handleSkuKeyDown} />
            <button onClick={openPopupF4} className="w-[18px] h-[18px] flex items-center justify-center text-white text-[10px]" style={{ background: '#2980b9' }} title="Search (F4)">≡</button>
            <button onClick={openPopupF1} className="w-[18px] h-[18px] flex items-center justify-center text-white text-[10px]" style={{ background: '#27ae60' }} title="Full inventory (F1)">+</button>

            <span className="ml-4 text-right pr-1">Purchase Order</span>
            <select value={grnPurchaseOrder} onChange={(e) => setGrnPurchaseOrder(e.target.value)} className="h-[18px] w-[140px] text-[10px] border border-[#999] bg-white px-1 outline-none">
              <option value="">--Select--</option>
              <option value="PO-001">PO-001</option>
              <option value="PO-002">PO-002</option>
            </select>

            <label className="flex items-center gap-1 ml-6">
              <input type="checkbox" checked={grnShowMarginCol} onChange={(e) => setGrnShowMarginCol(e.target.checked)} className="w-3 h-3" />
              Show Margin Column
            </label>
            <div className="flex-1" />
          </div>

          {/* ======== Title bar (compact, only working items) ======== */}
          <div className="flex items-center gap-2 px-2 py-[1px] border-b text-[9px]" style={{ borderColor: cBorder, background: cBg }}>
            <span className="font-semibold">Title</span>
            <input type="text" value={grnTitle} onChange={(e) => setGrnTitle(e.target.value)} className="flex-1 h-[18px] text-[10px] border border-[#999] px-1" />
            <button onClick={() => setCartItems((prev) => prev.map((it) => recalcItem({ ...it, rate: 0 })))} className="px-2 h-[18px] text-[9px] font-bold border" style={{ background: '#dce6f0', borderColor: '#999' }}>Clear Rates</button>
            <button onClick={() => setCartItems((prev) => prev.map((it) => recalcItem({ ...it, qty: 0 })))} className="px-2 h-[18px] text-[9px] font-bold border" style={{ background: '#dce6f0', borderColor: '#999' }}>Clear Qty</button>
          </div>

          {/* ======== MAIN GRN TABLE ======== */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-[10px]">
                <thead>
                  <tr style={{ background: cTableHead, color: cTableHeadText }}>
                    <th className="w-20 px-1 py-[3px] border border-[#9ab]">Product</th>
                    <th className="px-1 py-[3px] border border-[#9ab] text-left">Product Name</th>
                    <th className="w-12 px-1 py-[3px] border border-[#9ab]">Unit</th>
                    <th className="w-12 px-1 py-[3px] border border-[#9ab]">R Pkc</th>
                    <th className="w-14 px-1 py-[3px] text-right border border-[#9ab]">Cost</th>
                    {grnShowMarginCol && <th className="w-14 px-1 py-[3px] text-right border border-[#9ab]">Margin</th>}
                    {grnShowMarginCol && <th className="w-12 px-1 py-[3px] text-right border border-[#9ab]">Margin%</th>}
                    <th className="w-10 px-1 py-[3px] text-center border border-[#9ab]">Pack</th>
                    <th className="w-16 px-1 py-[3px] text-right border border-[#9ab]">Total Amt</th>
                    <th className="w-12 px-1 py-[3px] text-center border border-[#9ab]">Unit Qty</th>
                    <th className="w-20 px-1 py-[3px] border border-[#9ab]">Product Batch No.</th>
                    <th className="w-20 px-1 py-[3px] border border-[#9ab]">Expiry Date</th>
                    <th className="w-24 px-1 py-[3px] border border-[#9ab]">Comments</th>
                    <th className="w-10 px-1 py-[3px] text-center border border-[#9ab]">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {cartItems.length === 0 ? (
                    <tr><td colSpan={grnShowMarginCol ? 14 : 12} className="h-full bg-white">&nbsp;</td></tr>
                  ) : (
                    cartItems.map((item, idx) => {
                      const isActive = idx === activeRow;
                      const rowBg = isActive ? '#0078d7' : idx % 2 === 0 ? '#fff' : '#f0f7f0';
                      const rowColor = isActive ? '#fff' : '#000';
                      const cellBorder = isActive ? '#005a9e' : '#cdc';

                      const setItemField = <K extends keyof CartItem>(field: K, value: CartItem[K]) => {
                        setCartItems((prev) => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c));
                      };

                      return (
                        <tr key={idx} className="cursor-pointer"
                          style={{ background: rowBg, color: rowColor, fontWeight: isActive ? 600 : 400 }}
                          onClick={() => setActiveRow(idx)}>
                          <td className="px-1 py-[3px] border" style={{ borderColor: cellBorder }}>{item.productCode}</td>
                          <td className="px-1 py-[3px] border" style={{ borderColor: cellBorder }}>{item.productName}</td>
                          {/* Unit (read-only inline) */}
                          <td className="px-1 py-[3px] border text-center" style={{ borderColor: cellBorder }}>{item.unit || 'Tab'}</td>
                          {/* R Pkc (read-only) */}
                          <td className="px-1 py-[3px] border text-center" style={{ borderColor: cellBorder }}>{item.rPkc ?? 1}</td>
                          {/* Cost (F9 to edit, ←/→ navigate, Enter commit) */}
                          {(() => {
                            const colIdx = EDIT_COLS.indexOf('costPrice');
                            const isEditing = isActive && editMode && activeCol === colIdx;
                            return (
                              <td className="px-1 py-[3px] border text-right"
                                style={{ borderColor: cellBorder }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation(); setActiveRow(idx); setEditMode(true); setActiveCol(colIdx);
                                }}>
                                {isEditing ? (
                                  <input ref={editRef} type="number" step="0.01" autoFocus
                                    defaultValue={item.costPrice}
                                    onClick={(e) => e.stopPropagation()}
                                    onBlur={(e) => {
                                      const cp = parseFloat(e.target.value) || 0;
                                      if (cp !== item.costPrice) updateCartItem(idx, 'costPrice', cp);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === 'Escape') {
                                        e.preventDefault();
                                        const cp = parseFloat((e.target as HTMLInputElement).value) || 0;
                                        if (cp !== item.costPrice) updateCartItem(idx, 'costPrice', cp);
                                        setEditMode(false);
                                      }
                                    }}
                                    className="w-full text-right text-[10px] px-1 border-2 border-[#f39c12] bg-[#fffbe6] text-black font-bold outline-none"
                                  />
                                ) : (
                                  <span className="cursor-pointer">{item.costPrice.toFixed(2)}</span>
                                )}
                              </td>
                            );
                          })()}
                          {grnShowMarginCol && <td className="px-1 py-[3px] border text-right" style={{ borderColor: cellBorder }}>{item.margin.toFixed(2)}</td>}
                          {grnShowMarginCol && <td className="px-1 py-[3px] border text-right" style={{ borderColor: cellBorder }}>{item.marginPct.toFixed(1)}%</td>}
                          {/* Pack (F9 to edit) */}
                          {(() => {
                            const colIdx = EDIT_COLS.indexOf('pack');
                            const isEditing = isActive && editMode && activeCol === colIdx;
                            return (
                              <td className="px-1 py-[3px] border text-center"
                                style={{ borderColor: cellBorder }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation(); setActiveRow(idx); setEditMode(true); setActiveCol(colIdx);
                                }}>
                                {isEditing ? (
                                  <input ref={editRef} type="number" autoFocus
                                    defaultValue={item.pack ?? 1}
                                    onClick={(e) => e.stopPropagation()}
                                    onBlur={(e) => {
                                      const v = parseFloat(e.target.value) || 0;
                                      setItemField('pack', v);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === 'Escape') {
                                        e.preventDefault();
                                        const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                                        setItemField('pack', v);
                                        setEditMode(false);
                                      }
                                    }}
                                    className="w-full text-center text-[10px] px-1 border-2 border-[#f39c12] bg-[#fffbe6] text-black font-bold outline-none"
                                  />
                                ) : (
                                  <span className="cursor-pointer">{item.pack ?? 1}</span>
                                )}
                              </td>
                            );
                          })()}
                          <td className="px-1 py-[3px] border text-right" style={{ borderColor: cellBorder }}>{item.total.toFixed(2)}</td>
                          {/* Unit Qty (F9 to edit) */}
                          {(() => {
                            const colIdx = EDIT_COLS.indexOf('qty');
                            const isEditing = isActive && editMode && activeCol === colIdx;
                            return (
                              <td className="px-1 py-[3px] border text-center"
                                style={{ borderColor: cellBorder }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation(); setActiveRow(idx); setEditMode(true); setActiveCol(colIdx);
                                }}>
                                {isEditing ? (
                                  <input ref={editRef} type="number" autoFocus
                                    defaultValue={item.qty}
                                    onClick={(e) => e.stopPropagation()}
                                    onBlur={(e) => {
                                      const v = parseInt(e.target.value) || 0;
                                      if (v !== item.qty) updateCartItem(idx, 'qty', v);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === 'Escape') {
                                        e.preventDefault();
                                        const v = parseInt((e.target as HTMLInputElement).value) || 0;
                                        if (v !== item.qty) updateCartItem(idx, 'qty', v);
                                        setEditMode(false);
                                      }
                                    }}
                                    className="w-full text-center text-[10px] px-1 border-2 border-[#f39c12] bg-[#fffbe6] text-black font-bold outline-none"
                                  />
                                ) : (
                                  <span className="cursor-pointer">{item.qty}</span>
                                )}
                              </td>
                            );
                          })()}
                          <td className="px-0 py-0 border" style={{ borderColor: cellBorder }}>
                            <input type="text" value={item.batchNo || ''} onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setItemField('batchNo', e.target.value)}
                              className="w-full h-full text-[10px] px-1 bg-transparent border-0 outline-none"
                              style={{ color: rowColor }} />
                          </td>
                          <td className="px-0 py-0 border" style={{ borderColor: cellBorder }}>
                            <input type="text" value={item.expiryDate || ''} onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setItemField('expiryDate', e.target.value)}
                              placeholder="DD-MM-YYYY"
                              className="w-full h-full text-[10px] px-1 bg-transparent border-0 outline-none"
                              style={{ color: rowColor }} />
                          </td>
                          <td className="px-0 py-0 border" style={{ borderColor: cellBorder }}>
                            <input type="text" value={item.comment || ''} onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setItemField('comment', e.target.value)}
                              className="w-full h-full text-[10px] px-1 bg-transparent border-0 outline-none"
                              style={{ color: rowColor }} />
                          </td>
                          <td className="px-1 py-[3px] border text-center" style={{ borderColor: cellBorder }}>
                            <button onClick={(e) => { e.stopPropagation(); removeFromCart(idx); }} className="text-red-600 font-bold hover:text-red-800">×</button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Fixed yellow totals strip (does not scroll with rows) */}
            <table className="w-full text-[10px] border-t" style={{ borderColor: '#cdc', background: '#fff8b3' }}>
              <tbody>
                <tr style={{ background: '#fff8b3' }}>
                  <td className="w-20 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-12 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-12 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-14 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  {grnShowMarginCol && <td className="w-14 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>}
                  {grnShowMarginCol && <td className="w-12 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>}
                  <td className="w-10 px-1 py-[3px] border text-center font-bold" style={{ borderColor: '#cdc', background: '#fff8b3' }}>{cartItems.reduce((s, i) => s + (i.pack ?? 1), 0)}</td>
                  <td className="w-16 px-1 py-[3px] border text-right font-bold" style={{ borderColor: '#cdc', background: '#fff8b3' }}>{grossTotal.toFixed(2)}</td>
                  <td className="w-12 px-1 py-[3px] border text-center font-bold" style={{ borderColor: '#cdc', background: '#fff8b3' }}>{cartItems.reduce((s, i) => s + i.qty, 0)}</td>
                  <td className="w-20 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-20 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-24 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                  <td className="w-10 px-1 py-[3px] border" style={{ borderColor: '#cdc', background: '#fff8b3' }}></td>
                </tr>
              </tbody>
            </table>

            {/* Record nav */}
            <div className="flex items-center gap-1 px-2 py-[2px] border-t text-[9px]" style={{ borderColor: cBorder, background: cBg }}>
              <span className="font-semibold mr-1">Record</span>
              <button onClick={() => setActiveRow(0)} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">|◀</button>
              <button onClick={() => setActiveRow((r) => Math.max(0, r - 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">◀◀</button>
              <button onClick={() => setActiveRow((r) => Math.max(0, r - 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">◀</button>
              <input readOnly value={cartItems.length > 0 ? activeRow + 1 : 0} className="w-[28px] h-[16px] text-center text-[9px] border border-[#999] bg-white" />
              <span className="mx-1">Of {cartItems.length}</span>
              <button onClick={() => setActiveRow((r) => Math.min(cartItems.length - 1, r + 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">▶</button>
              <button onClick={() => setActiveRow((r) => Math.min(cartItems.length - 1, r + 1))} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">▶▶</button>
              <button onClick={() => setActiveRow(cartItems.length - 1)} className="w-[18px] h-[16px] border border-[#999] bg-white text-[8px]">▶|</button>
            </div>
          </div>

          {/* ======== GRN FOOTER TOOLBAR ======== */}
          <div className="flex items-center gap-1 px-2 py-[3px] border-t" style={{ borderColor: cBorder, background: '#c0d8c0' }}>
            <button onClick={() => setActiveRow(0)} className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[11px] font-bold" style={{ background: '#2980b9' }}>|◀</button>
            <button onClick={() => setActiveRow((r) => Math.max(0, r - 1))} className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[11px] font-bold" style={{ background: '#2980b9' }}>◀◀</button>
            <button onClick={() => setActiveRow((r) => Math.min(cartItems.length - 1, r + 1))} className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[11px] font-bold" style={{ background: '#2980b9' }}>▶▶</button>
            <button onClick={() => setActiveRow(cartItems.length - 1)} className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[11px] font-bold" style={{ background: '#2980b9' }}>▶|</button>
            <div className="w-[1px] h-[20px] bg-[#999] mx-2" />
            <button onClick={openPopupF1} title="New (F1)" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[14px]" style={{ background: '#27ae60' }}>+</button>
            <button onClick={() => { if (currentView === 'GRN') triggerGrnSave(); else if (cartItems.length > 0) { setDialogFocus('yes'); setSaveDialogOpen(true); } }} title="Save (Ctrl+S)" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[12px]" style={{ background: '#3498db' }}>💾</button>
            <button title="Edit (F9)" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[12px]" style={{ background: '#f39c12' }}>✏</button>
            <button title="View" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[12px]" style={{ background: '#8e44ad' }}>▦</button>
            <button onClick={() => { if (activeRow >= 0) removeFromCart(activeRow); }} title="Delete (Del)" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[14px] font-bold" style={{ background: '#e74c3c' }}>−</button>
            <div className="w-[1px] h-[20px] bg-[#999] mx-2" />
            <span className="text-[10px] font-semibold">GRN Hold[{heldCarts.length}]</span>
            <button onClick={holdCurrentCart} className="px-3 h-[20px] text-[9px] font-bold border" style={{ background: '#dce6f0', borderColor: '#999' }}>Hold</button>
            <button onClick={() => heldCarts.length > 0 && switchToHeldCart(heldCarts.length - 1)} className="px-3 h-[20px] text-[9px] font-bold border" style={{ background: '#dce6f0', borderColor: '#999' }}>Retrieve</button>
            <div className="w-[1px] h-[20px] bg-[#999] mx-2" />
            <button title="Comment" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[12px]" style={{ background: '#16a085' }}>💬</button>
            <button onClick={() => { setCartItems([]); setActiveRow(-1); }} title="Clear" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[14px]" style={{ background: '#e67e22' }}>⊘</button>
            <div className="flex-1" />
            <button title="Print" className="w-[28px] h-[28px] rounded-sm flex items-center justify-center text-white text-[12px]" style={{ background: '#7f8c8d' }}>📄</button>
          </div>
        </>
      )}

      {/* ======== SAVE DIALOG ======== */}
      {saveDialogOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.35)' }}>
          <div className="bg-[#f0f0f0] border border-[#888] shadow-xl rounded-sm" style={{ minWidth: 320 }}>
            {/* Title bar */}
            <div className="flex items-center h-[26px] bg-gradient-to-r from-[#4a5568] to-[#718096] px-3 rounded-t-sm">
              <span className="text-[11px] text-white font-semibold">Ahmad Pharmacy</span>
              <div className="flex-1" />
              <button onClick={handleSaveNo} className="text-white hover:text-red-300 text-[12px]">✕</button>
            </div>
            {/* Body */}
            <div className="flex items-center gap-3 px-5 py-5">
              <span className="text-[28px]">❓</span>
              <span className="text-[13px]">Do you want to save?</span>
            </div>
            {/* Buttons */}
            <div className="flex justify-center gap-3 px-5 pb-4">
              <button onClick={() => handleSaveYes()}
                className={`px-6 py-[5px] text-[12px] font-bold rounded-sm ${dialogFocus === 'yes' ? 'bg-[#2980b9] text-white border-2 border-[#1a5276] ring-2 ring-[#2980b9]' : 'bg-[#ccc] text-black border border-[#999]'}`}>
                Yes
              </button>
              <button onClick={handleSaveNo}
                className={`px-6 py-[5px] text-[12px] font-bold rounded-sm ${dialogFocus === 'no' ? 'bg-[#2980b9] text-white border-2 border-[#1a5276] ring-2 ring-[#2980b9]' : 'bg-white text-black border border-[#999]'}`}>
                No
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======== NEGATIVE MARGIN WARNING ======== */}
      {marginWarning && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.35)' }}>
          <div className="bg-[#f0f0f0] border border-[#888] shadow-xl rounded-sm" style={{ minWidth: 340 }}>
            <div className="flex items-center h-[26px] bg-gradient-to-r from-[#c0392b] to-[#e74c3c] px-3 rounded-t-sm">
              <span className="text-[11px] text-white font-semibold">Ahmad Pharmacy — Warning</span>
              <div className="flex-1" />
              <button onClick={() => setMarginWarning(null)} className="text-white hover:text-red-200 text-[12px]">✕</button>
            </div>
            <div className="flex items-center gap-3 px-5 py-5">
              <span className="text-[28px]">⚠️</span>
              <span className="text-[13px]">Margin is negative! Do you still want to keep this discount?</span>
            </div>
            <div className="flex justify-center gap-3 px-5 pb-4">
              <button onClick={() => { setMarginWarning(null); }}
                className={`px-6 py-[5px] text-[12px] font-bold rounded-sm ${marginDialogFocus === 'yes' ? 'bg-[#e74c3c] text-white border-2 border-[#c0392b] ring-2 ring-[#e74c3c]' : 'bg-[#ccc] text-black border border-[#999]'}`}>
                Yes
              </button>
              <button onClick={() => {
                updateCartItem(marginWarning.index, 'uDiscount', 0);
                setMarginWarning(null);
              }}
                className={`px-6 py-[5px] text-[12px] font-bold rounded-sm ${marginDialogFocus === 'no' ? 'bg-[#2980b9] text-white border-2 border-[#1a5276] ring-2 ring-[#2980b9]' : 'bg-white text-black border border-[#999]'}`}>
                No
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======== PRINT RECEIPT (hidden, only visible when printing) ======== */}
      <div id="print-receipt">
        {receiptData && (
          <div style={{ fontFamily: "'Courier New', Courier, monospace", fontSize: '12px', lineHeight: '1.4', color: '#000' }}>
            <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '14px', textDecoration: 'underline', marginBottom: 4 }}>
              AHMAD WELLNESS PHARMACY
            </div>
            <div style={{ textAlign: 'center', fontSize: '11px' }}>
              Shop # 48 Main Dubai Town 7-KM<br />Raiwind Road Lahore
            </div>
            <div style={{ textAlign: 'center', fontSize: '11px', marginBottom: 6 }}>
              Contact 03007484616, 03088064649
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
              <span>Pos: 01</span>
              <span>Mop : {paymentMode === 'Cash' ? 'Cash Sales' : paymentMode === 'Credit' ? 'Credit' : 'Credit Card'}</span>
            </div>
            <div style={{ marginTop: 6, fontSize: '11px' }}>
              Receipt #: {receiptData.receiptNo}
            </div>
            <div style={{ fontSize: '11px', marginBottom: 6 }}>
              Date: {receiptData.saleDate}
            </div>
            <div style={{ borderTop: '1px dashed #000', marginBottom: 4 }} />
            <table style={{ width: '100%', fontSize: '11px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px dashed #000' }}>
                  <th style={{ textAlign: 'left', padding: '2px 0', fontWeight: 'bold' }}>Sr.</th>
                  <th style={{ textAlign: 'left', padding: '2px 0', fontWeight: 'bold' }}>Product</th>
                  <th style={{ textAlign: 'right', padding: '2px 0', fontWeight: 'bold' }}>Price</th>
                  <th style={{ textAlign: 'right', padding: '2px 0', fontWeight: 'bold' }}>Qty</th>
                  <th style={{ textAlign: 'right', padding: '2px 0', fontWeight: 'bold' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {receiptData.items.map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ padding: '1px 0', verticalAlign: 'top' }}>{idx + 1}</td>
                    <td style={{ padding: '1px 4px' }}>{item.productName}</td>
                    <td style={{ textAlign: 'right', padding: '1px 0' }}>{item.rate.toFixed(2)}</td>
                    <td style={{ textAlign: 'right', padding: '1px 0' }}>{item.qty}</td>
                    <td style={{ textAlign: 'right', padding: '1px 0' }}>{item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ borderTop: '1px dashed #000', marginTop: 4 }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 16, fontSize: '11px', fontWeight: 'bold', padding: '4px 0' }}>
              <span>Gross Total:</span>
              <span>{receiptData.qty}</span>
              <span>{receiptData.netTotal.toFixed(2)}</span>
            </div>
            <div style={{ borderTop: '1px dashed #000' }} />
            <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '13px', padding: '6px 0' }}>
              Net Total: &nbsp;&nbsp; {receiptData.netTotal.toFixed(2)}
            </div>
            <div style={{ borderTop: '1px dashed #000', marginBottom: 6 }} />
            <div style={{ fontSize: '10px', lineHeight: 1.3 }}>
              1.Fridge items and medical electronic equipment's are not returnable.<br />
              2.Without invoice items are not returnable.<br />
              3.Ophthalmic drops are not returnable.
            </div>
            <div style={{ textAlign: 'center', marginTop: 8, fontSize: '11px' }}>
              Thank you for your visit
            </div>
            <div style={{ textAlign: 'center', fontSize: '10px', marginTop: 2 }}>
              Ahmad Pharmacy POS System
            </div>
          </div>
        )}
      </div>

      {/* ======== SEARCH RECEIPT POPUP ======== */}
      <SearchReceiptPopup
        visible={searchReceiptOpen}
        onClose={() => setSearchReceiptOpen(false)}
        onLoadReceipt={handleLoadReceipt}
        extraInvoices={savedInvoices}
      />

      {/* ======== RETURN ITEMS POPUP ======== */}
      <SearchReceiptPopup
        visible={returnReceiptOpen}
        onClose={() => setReturnReceiptOpen(false)}
        onLoadReceipt={() => {}}
        extraInvoices={savedInvoices}
        returnMode={true}
        onReturnItems={(selected) => {
          setCartItems((prev) => {
            const next = [...prev];
            selected.forEach(({ item, returnQty }) => {
              next.push({
                sr: next.length + 1,
                productCode: item.productCode,
                productName: item.productName,
                rate: item.rate,
                costPrice: item.rate * 0.85,
                qty: returnQty,
                uDiscount: 0,
                discount: 0,
                margin: 0,
                marginPct: 0,
                total: -(item.rate * returnQty),
                isReturn: true,
              });
            });
            return next.map((c, i) => ({ ...c, sr: i + 1 }));
          });
          setReturnReceiptOpen(false);
        }}
      />

      {/* ======== POPUP ======== */}
      <ProductSearchPopup
        visible={popupMode !== null}
        title={popupMode?.title || 'Product Code Help'}
        inventory={inventory}
        holdMode={holdMode}
        onSelect={handlePopupSelect}
        onClose={handlePopupClose}
      />

      {/* ======== TOAST NOTIFICATION ======== */}
      {toast && (
        <div className="fixed top-4 right-4 z-[999999] animate-fade-in"
          style={{
            background: toast.type === 'success' ? '#27ae60' : '#e74c3c',
            color: 'white',
            padding: '10px 20px',
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            maxWidth: 350,
          }}>
          <div className="flex items-center gap-2">
            <span>{toast.type === 'success' ? '✓' : '⚠'}</span>
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="ml-2 text-white/70 hover:text-white">✕</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PharmacyPOS;
