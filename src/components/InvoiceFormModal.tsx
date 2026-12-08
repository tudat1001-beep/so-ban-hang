import React, { useMemo, useState } from 'react';
import { Plus, Trash2, UserPlus, X, Sparkles, Search, ChevronDown } from 'lucide-react';
import {
  AppDatabase,
  Customer,
  Invoice,
  InvoiceComputed,
  InvoiceItem,
  Payment,
} from '../types/models';
import { formatVND, generateId, todayISO } from '../utils/format';
import {
  getAllProductSuggestions,
  getLatestCustomerDebt,
  getSuggestedPrices,
} from '../utils/calculations';
import { CurrencyInput } from './CurrencyInput';
import { InvoiceReceiptCard } from './InvoiceReceiptCard';

interface InvoiceFormModalProps {
  db: AppDatabase;
  computedInvoices: InvoiceComputed[];
  editingInvoice?: InvoiceComputed | null;
  onClose: () => void;
  onSave: (payload: {
    invoice: Invoice;
    items: InvoiceItem[];
    initialPayment?: Payment;
    newCustomer?: Customer;
  }) => void;
}

interface DraftItem {
  id: string;
  productName: string;
  quantity: number;
  sellPrice: number;
  costPrice: number;
}

export const InvoiceFormModal: React.FC<InvoiceFormModalProps> = ({
  db,
  computedInvoices,
  editingInvoice,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(editingInvoice);
  const [date, setDate] = useState(editingInvoice?.date || todayISO());
  const [customerId, setCustomerId] = useState(editingInvoice?.customerId || '');
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerNote, setNewCustomerNote] = useState('');
  const [customerSearch, setCustomerSearch] = useState(() => {
    if (!editingInvoice?.customerId) return '';
    return db.customers.find((c) => c.id === editingInvoice.customerId)?.name || '';
  });
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return db.customers;
    return db.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q)
    );
  }, [db.customers, customerSearch]);

  const initialDebt = useMemo(() => {
    if (editingInvoice) {
      return {
        previousDebt: editingInvoice.previousDebt,
        previousDebtDate: editingInvoice.previousDebtDate,
      };
    }
    if (!customerId) return { previousDebt: 0, previousDebtDate: '' };
    return getLatestCustomerDebt(computedInvoices, customerId);
  }, [editingInvoice, customerId, computedInvoices]);

  const [previousDebt, setPreviousDebt] = useState(initialDebt.previousDebt);
  const [previousDebtDate, setPreviousDebtDate] = useState(initialDebt.previousDebtDate);
  const [note, setNote] = useState(editingInvoice?.note || '');
  const [paidNow, setPaidNow] = useState(0);

  const [items, setItems] = useState<DraftItem[]>(() => {
    if (editingInvoice && editingInvoice.items.length > 0) {
      return editingInvoice.items.map((it) => ({
        id: it.id,
        productName: it.productName,
        quantity: it.quantity,
        sellPrice: it.sellPrice,
        costPrice: it.costPrice,
      }));
    }
    return [];
  });

  // Popup thêm / sửa sản phẩm
  const [showItemPopup, setShowItemPopup] = useState(false);
  const [editingItemIdx, setEditingItemIdx] = useState<number | null>(null);
  const [popName, setPopName] = useState('');
  const [popQtyText, setPopQtyText] = useState('1');
  const [popSellPrice, setPopSellPrice] = useState(0);
  const [popCostPrice, setPopCostPrice] = useState(0);
  const [popHint, setPopHint] = useState<string | undefined>(undefined);

  const popQty = Math.max(1, Number(popQtyText) || 1);

  const productSuggestions = useMemo(() => getAllProductSuggestions(db), [db]);
  const filteredSuggestions = useMemo(() => {
    const q = popName.trim().toLowerCase();
    if (!q) return productSuggestions.slice(0, 8);
    return productSuggestions.filter((s) => s.toLowerCase().includes(q)).slice(0, 8);
  }, [productSuggestions, popName]);

  const handleCustomerChange = (newId: string, newName?: string) => {
    setCustomerId(newId);
    if (newName !== undefined) setCustomerSearch(newName);
    setShowCustomerDropdown(false);
    if (!isEditing) {
      const debt = getLatestCustomerDebt(computedInvoices, newId);
      setPreviousDebt(debt.previousDebt);
      setPreviousDebtDate(debt.previousDebtDate);
    }
  };

  const openAddItemPopup = () => {
    setEditingItemIdx(null);
    setPopName('');
    setPopQtyText('1');
    setPopSellPrice(0);
    setPopCostPrice(0);
    setPopHint(undefined);
    setShowItemPopup(true);
  };

  const openEditItemPopup = (idx: number) => {
    const it = items[idx];
    setEditingItemIdx(idx);
    setPopName(it.productName);
    setPopQtyText(String(it.quantity));
    setPopSellPrice(it.sellPrice);
    setPopCostPrice(it.costPrice);
    setPopHint(undefined);
    setShowItemPopup(true);
  };

  const handlePickProductName = (name: string) => {
    setPopName(name);
    const suggestion = getSuggestedPrices(db, name, customerId);
    if (suggestion) {
      setPopSellPrice(suggestion.sellPrice);
      setPopCostPrice(suggestion.costPrice);
      setPopHint(suggestion.source);
    } else {
      setPopHint(undefined);
    }
  };

  const savePopupItem = (keepOpen: boolean) => {
    if (!popName.trim()) {
      alert('Vui lòng nhập hoặc chọn tên sản phẩm');
      return;
    }
    const nextItem: DraftItem = {
      id: editingItemIdx !== null ? items[editingItemIdx].id : generateId('it'),
      productName: popName.trim(),
      quantity: Math.max(1, popQty || 1),
      sellPrice: popSellPrice || 0,
      costPrice: popCostPrice || 0,
    };

    if (editingItemIdx !== null) {
      setItems((prev) => prev.map((it, i) => (i === editingItemIdx ? nextItem : it)));
    } else {
      setItems((prev) => [...prev, nextItem]);
    }

    if (keepOpen) {
      setEditingItemIdx(null);
      setPopName('');
      setPopQtyText('1');
      setPopSellPrice(0);
      setPopCostPrice(0);
      setPopHint(undefined);
    } else {
      setShowItemPopup(false);
    }
  };

  const handleSavePopupItem = (e: React.FormEvent) => {
    e.preventDefault();
    savePopupItem(false);
  };

  const removeItemRow = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalAmount = items.reduce((s, it) => s + it.sellPrice * it.quantity, 0);
  const totalCost = items.reduce((s, it) => s + it.costPrice * it.quantity, 0);
  const totalProfit = totalAmount - totalCost;

  const previewInvoice: InvoiceComputed = useMemo(() => {
    const customerName = addingCustomer
      ? newCustomerName.trim() || 'Khách hàng mới'
      : db.customers.find((c) => c.id === customerId)?.name || 'Khách hàng';
    const existingPaid = editingInvoice?.paidAmount ?? 0;
    const paidAmount = isEditing ? existingPaid : paidNow;
    const remaining = totalAmount + previousDebt - paidAmount;

    return {
      id: editingInvoice?.id || 'preview',
      date,
      customerId,
      customerName,
      previousDebt,
      previousDebtDate,
      note,
      updatedAt: new Date().toISOString(),
      items: items.map((it) => ({
        id: it.id,
        invoiceId: editingInvoice?.id || 'preview',
        productName: it.productName,
        quantity: it.quantity,
        sellPrice: it.sellPrice,
        costPrice: it.costPrice,
        date,
      })),
      payments: editingInvoice?.payments ?? [],
      totalAmount,
      totalCost,
      profit: totalProfit,
      paidAmount,
      remaining,
    };
  }, [
    addingCustomer,
    newCustomerName,
    db.customers,
    customerId,
    editingInvoice,
    isEditing,
    paidNow,
    totalAmount,
    totalCost,
    totalProfit,
    previousDebt,
    previousDebtDate,
    date,
    note,
    items,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let finalCustomerId = customerId;
    let createdCustomer: Customer | undefined;

    if (addingCustomer) {
      if (!newCustomerName.trim()) {
        alert('Vui lòng nhập tên khách hàng mới');
        return;
      }
      finalCustomerId = generateId('kh');
      createdCustomer = {
        id: finalCustomerId,
        name: newCustomerName.trim(),
        note: newCustomerNote.trim(),
        updatedAt: new Date().toISOString(),
      };
    }

    if (!finalCustomerId) {
      alert('Vui lòng chọn hoặc tạo khách hàng');
      return;
    }

    if (items.length === 0) {
      alert('Vui lòng bấm "+ Thêm sản phẩm" để thêm ít nhất 1 mặt hàng');
      return;
    }

    const invoiceId = editingInvoice?.id || generateId('hd');
    const now = new Date().toISOString();

    const invoice: Invoice = {
      id: invoiceId,
      date,
      customerId: finalCustomerId,
      previousDebt,
      previousDebtDate,
      note: note.trim(),
      updatedAt: now,
    };

    const finalItems: InvoiceItem[] = items.map((it) => ({
      id: it.id,
      invoiceId,
      productName: it.productName.trim(),
      quantity: Math.max(1, it.quantity || 1),
      sellPrice: it.sellPrice || 0,
      costPrice: it.costPrice || 0,
      date,
    }));

    const initialPayment: Payment | undefined =
      !isEditing && paidNow > 0
        ? {
            id: generateId('pm'),
            invoiceId,
            date,
            amount: paidNow,
            note: 'Thanh toán khi lập đơn',
          }
        : undefined;

    onSave({
      invoice,
      items: finalItems,
      initialPayment,
      newCustomer: createdCustomer,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
      {/* Top Bar gọn */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="text-sm font-bold text-slate-900">
          {isEditing ? 'Sửa hóa đơn' : 'Tạo đơn bán hàng'}
        </h2>
        <button
          type="submit"
          form="invoice-form"
          className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white active:scale-95"
        >
          Lưu đơn
        </button>
      </div>

      <form
        id="invoice-form"
        onSubmit={handleSubmit}
        className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5 pb-20"
      >
        {/* Ngày & Khách hàng gọn */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                Ngày bán
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-teal-600"
                required
              />
            </div>

            <div className="col-span-2">
              <div className="mb-0.5 flex items-center justify-between">
                <label className="text-[11px] font-medium text-slate-600">Khách hàng</label>
                <button
                  type="button"
                  onClick={() => {
                    const next = !addingCustomer;
                    setAddingCustomer(next);
                    if (next) {
                      setCustomerId('');
                      setPreviousDebt(0);
                      setPreviousDebtDate('');
                      setShowCustomerDropdown(false);
                    }
                  }}
                  className="flex items-center gap-0.5 text-[11px] font-semibold text-teal-700"
                >
                  <UserPlus className="h-3 w-3" />
                  <span>{addingCustomer ? 'Chọn sẵn' : 'Khách mới'}</span>
                </button>
              </div>

              {addingCustomer ? (
                <input
                  type="text"
                  placeholder="Tên khách mới *"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-teal-300 bg-teal-50/40 px-2 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              ) : (
                <div className="relative">
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={customerSearch}
                      onFocus={() => setShowCustomerDropdown(true)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomerSearch(val);
                        setShowCustomerDropdown(true);
                        const selected = db.customers.find((c) => c.id === customerId);
                        if (selected && selected.name !== val) {
                          setCustomerId('');
                          if (!isEditing) {
                            setPreviousDebt(0);
                            setPreviousDebtDate('');
                          }
                        }
                      }}
                      placeholder="Tìm hoặc chọn khách hàng..."
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-12 pl-2 text-xs font-medium text-slate-900 outline-none focus:border-teal-600"
                    />
                    {customerSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerSearch('');
                          setCustomerId('');
                          if (!isEditing) {
                            setPreviousDebt(0);
                            setPreviousDebtDate('');
                          }
                          setShowCustomerDropdown(true);
                        }}
                        className="absolute right-6 rounded-full p-0.5 text-slate-400 hover:bg-slate-100"
                        aria-label="Xóa tìm khách"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCustomerDropdown((v) => !v)}
                      className="absolute right-1.5 rounded p-0.5 text-slate-400"
                      aria-label="Mở danh sách khách"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {showCustomerDropdown && (
                    <div className="absolute right-0 left-0 z-30 mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                      {filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleCustomerChange(c.id, c.name)}
                          className={`flex w-full items-center justify-between border-b border-slate-100 px-2.5 py-2 text-left text-xs last:border-b-0 ${
                            c.id === customerId
                              ? 'bg-teal-50 font-bold text-teal-800'
                              : 'text-slate-800 active:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {c.note && (
                            <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                              {c.note}
                            </span>
                          )}
                        </button>
                      ))}
                      {filteredCustomers.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingCustomer(true);
                            setCustomerId('');
                            setPreviousDebt(0);
                            setPreviousDebtDate('');
                            setNewCustomerName(customerSearch);
                            setShowCustomerDropdown(false);
                          }}
                          className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left text-xs font-semibold text-teal-700 hover:bg-teal-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Thêm khách mới "{customerSearch}"</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {addingCustomer && (
            <input
              type="text"
              placeholder="Ghi chú khách (SĐT, địa chỉ...)"
              value={newCustomerNote}
              onChange={(e) => setNewCustomerNote(e.target.value)}
              className="w-full rounded-lg border border-teal-200 bg-teal-50/30 px-2 py-1.5 text-xs outline-none focus:border-teal-600"
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            <CurrencyInput
              label="Nợ cũ tự động"
              value={previousDebt}
              onChange={setPreviousDebt}
              helperText={previousDebtDate ? `Đơn ${previousDebtDate}` : undefined}
            />
            {!isEditing ? (
              <CurrencyInput
                label="Khách trả ngay"
                value={paidNow}
                onChange={setPaidNow}
              />
            ) : (
              <div>
                <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                  Ghi chú đơn
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Giao chiều..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              </div>
            )}
          </div>

          {!isEditing && (
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú đơn (nếu có)..."
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-teal-600"
            />
          )}
        </div>

        {/* Bảng mặt hàng bán gọn + nút mở Popup */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-2">
            <h3 className="text-xs font-bold text-slate-800">
              Sản phẩm bán ({items.length})
            </h3>
            <button
              type="button"
              onClick={openAddItemPopup}
              className="flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm sản phẩm</span>
            </button>
          </div>

          {items.length === 0 ? (
            <button
              type="button"
              onClick={openAddItemPopup}
              className="w-full py-6 text-center text-xs text-slate-400 hover:bg-slate-50"
            >
              Chưa có sản phẩm. Bấm <strong className="text-teal-700">+ Thêm sản phẩm</strong> để chọn hàng bán.
            </button>
          ) : (
            <div className="overflow-hidden p-2">
              <table className="w-full border-collapse border border-slate-500 text-left text-[10px] tabular-nums">
                <thead>
                  <tr className="bg-white font-bold text-slate-950">
                    <th className="border border-slate-500 px-1.5 py-1">
                      Tên mặt hàng
                    </th>
                    <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-center">
                      SL
                    </th>
                    <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-right">
                      Đơn giá
                    </th>
                    <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-right">
                      Thành tiền
                    </th>
                    <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={it.id} className="bg-white active:bg-slate-50">
                      <td
                        onClick={() => openEditItemPopup(idx)}
                        className="cursor-pointer border border-slate-500 px-1.5 py-1.5 font-medium text-slate-950 break-words"
                      >
                        {it.productName}
                      </td>
                      <td
                        onClick={() => openEditItemPopup(idx)}
                        className="cursor-pointer whitespace-nowrap border border-slate-500 px-1 py-1.5 text-center font-medium text-slate-950"
                      >
                        {it.quantity}
                      </td>
                      <td
                        onClick={() => openEditItemPopup(idx)}
                        className="cursor-pointer whitespace-nowrap border border-slate-500 px-1 py-1.5 text-right text-slate-900"
                      >
                        {formatVND(it.sellPrice, false)}
                      </td>
                      <td
                        onClick={() => openEditItemPopup(idx)}
                        className="cursor-pointer whitespace-nowrap border border-slate-500 px-1 py-1.5 text-right font-bold text-red-600"
                      >
                        {formatVND(it.sellPrice * it.quantity, false)}
                      </td>
                      <td className="whitespace-nowrap border border-slate-500 px-1 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="rounded p-0.5 text-rose-500 hover:bg-rose-50"
                          aria-label="Xóa dòng"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-white">
                    <td
                      colSpan={3}
                      className="border border-slate-500 px-1.5 py-1 font-bold text-red-600"
                    >
                      Thành tiền:
                    </td>
                    <td
                      colSpan={2}
                      className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-extrabold text-red-600"
                    >
                      {formatVND(totalAmount, false)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Xem trước phiếu hóa đơn trực tiếp ngay bên dưới phần bán hàng */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-0.5 text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-500">
              Xem trước hóa đơn
            </span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              Lãi đơn: +{formatVND(totalProfit)}
            </span>
          </div>
          <InvoiceReceiptCard
            invoice={previewInvoice}
            settings={db.settings}
            hideActions
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white shadow-sm active:scale-[0.99]"
        >
          Lưu hóa đơn
        </button>
      </form>

      {/* POPUP Thêm / Sửa sản phẩm */}
      {showItemPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3">
          <form
            onSubmit={handleSavePopupItem}
            className="w-full max-w-sm space-y-2.5 rounded-2xl bg-white p-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-900">
                {editingItemIdx !== null ? 'Sửa sản phẩm' : 'Thêm sản phẩm vào đơn'}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemPopup(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                Tên sản phẩm *
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={popName}
                  onChange={(e) => handlePickProductName(e.target.value)}
                  placeholder="Gõ tên hoặc chọn nhanh bên dưới..."
                  className="w-full rounded-lg border border-slate-200 py-1.5 pr-2.5 pl-8 text-xs font-medium outline-none focus:border-teal-600"
                />
              </div>
              {popHint && (
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-teal-700">
                  <Sparkles className="h-3 w-3" />
                  <span>{popHint}</span>
                </p>
              )}
            </div>

            {/* Danh sách chọn nhanh sản phẩm 1 chạm */}
            {filteredSuggestions.length > 0 && (
              <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-lg bg-slate-50 p-1.5">
                {filteredSuggestions.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handlePickProductName(name)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                      popName.trim().toLowerCase() === name.toLowerCase()
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                  Số lượng
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={popQtyText}
                  onChange={(e) => setPopQtyText(e.target.value.replace(/[^\d]/g, ''))}
                  onBlur={() => {
                    if (!popQtyText || Number(popQtyText) < 1) setPopQtyText('1');
                  }}
                  placeholder="1"
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-center text-xs font-bold outline-none focus:border-teal-600"
                />
              </div>
              <CurrencyInput
                label="Giá bán"
                value={popSellPrice}
                onChange={setPopSellPrice}
              />
              <CurrencyInput
                label="Giá gốc"
                value={popCostPrice}
                onChange={setPopCostPrice}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] tabular-nums">
              <span className="text-slate-500">
                Thành tiền:{' '}
                <strong className="text-slate-900">
                  {formatVND(popSellPrice * popQty)}
                </strong>
              </span>
              <span className="text-slate-500">
                Lãi:{' '}
                <strong
                  className={
                    popSellPrice - popCostPrice >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }
                >
                  {formatVND((popSellPrice - popCostPrice) * popQty)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => savePopupItem(true)}
                className="rounded-xl border border-teal-700 bg-white py-2 text-xs font-bold text-teal-800 active:scale-[0.99]"
              >
                Lưu & Thêm tiếp
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-700 py-2 text-xs font-bold text-white active:scale-[0.99]"
              >
                {editingItemIdx !== null ? 'Cập nhật' : 'Xong'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
