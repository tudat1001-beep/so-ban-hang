import React, { useMemo, useState } from 'react';
import { Plus, Trash2, UserPlus, X, Sparkles } from 'lucide-react';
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
  priceHint?: string;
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
  const [customerId, setCustomerId] = useState(
    editingInvoice?.customerId || db.customers[0]?.id || ''
  );
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerNote, setNewCustomerNote] = useState('');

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
    return [
      {
        id: generateId('it'),
        productName: '',
        quantity: 1,
        sellPrice: 0,
        costPrice: 0,
      },
    ];
  });

  const productSuggestions = useMemo(() => getAllProductSuggestions(db), [db]);

  const handleCustomerChange = (newId: string) => {
    setCustomerId(newId);
    if (!isEditing) {
      const debt = getLatestCustomerDebt(computedInvoices, newId);
      setPreviousDebt(debt.previousDebt);
      setPreviousDebtDate(debt.previousDebtDate);
    }
  };

  const handleProductNameChange = (idx: number, name: string) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const suggestion = getSuggestedPrices(db, name, customerId);
        if (suggestion) {
          return {
            ...row,
            productName: name,
            sellPrice: suggestion.sellPrice,
            costPrice: suggestion.costPrice,
            priceHint: suggestion.matchedCustomer
              ? 'Giá gần nhất của khách này'
              : 'Giá gần nhất của mặt hàng',
          };
        }
        return { ...row, productName: name, priceHint: undefined };
      })
    );
  };

  const updateItemField = <K extends keyof DraftItem>(
    idx: number,
    field: K,
    value: DraftItem[K]
  ) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('it'),
        productName: '',
        quantity: 1,
        sellPrice: 0,
        costPrice: 0,
      },
    ]);
  };

  const removeItemRow = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const totalAmount = items.reduce((s, it) => s + it.sellPrice * it.quantity, 0);
  const totalCost = items.reduce((s, it) => s + it.costPrice * it.quantity, 0);
  const totalProfit = totalAmount - totalCost;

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

    const validItems = items.filter((it) => it.productName.trim() !== '');
    if (validItems.length === 0) {
      alert('Vui lòng nhập ít nhất 1 mặt hàng');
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

    const finalItems: InvoiceItem[] = validItems.map((it) => ({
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
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-base font-bold text-slate-900">
          {isEditing ? 'Sửa hóa đơn' : 'Tạo hóa đơn mới'}
        </h2>
        <button
          type="submit"
          form="invoice-form"
          className="rounded-xl bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white active:scale-95"
        >
          Lưu
        </button>
      </div>

      <form
        id="invoice-form"
        onSubmit={handleSubmit}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-24"
      >
        {/* Ngày & Khách hàng */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Ngày bán</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-600"
              required
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600">Khách hàng</label>
              <button
                type="button"
                onClick={() => setAddingCustomer((v) => !v)}
                className="flex items-center gap-1 text-xs font-semibold text-teal-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{addingCustomer ? 'Chọn khách có sẵn' : 'Thêm khách mới'}</span>
              </button>
            </div>

            {addingCustomer ? (
              <div className="space-y-2 rounded-xl bg-teal-50/60 p-2.5">
                <input
                  type="text"
                  placeholder="Tên khách hàng mới *"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
                <input
                  type="text"
                  placeholder="Ghi chú khách (SĐT, địa chỉ...)"
                  value={newCustomerNote}
                  onChange={(e) => setNewCustomerNote(e.target.value)}
                  className="w-full rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
            ) : (
              <select
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-600"
              >
                <option value="">-- Chọn khách hàng --</option>
                {db.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <CurrencyInput
              label="Nợ cũ tự động"
              value={previousDebt}
              onChange={setPreviousDebt}
              helperText={
                previousDebtDate ? `Từ đơn ngày ${previousDebtDate}` : undefined
              }
            />
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Ghi chú đơn hàng
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Giao chiều..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Danh sách mặt hàng */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-800">
              Danh sách mặt hàng ({items.length})
            </h3>
            <button
              type="button"
              onClick={addItemRow}
              className="flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm dòng</span>
            </button>
          </div>

          <datalist id="product-suggestions">
            {productSuggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          {items.map((item, idx) => (
            <div
              key={item.id}
              className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Mặt hàng #{idx + 1}</span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItemRow(idx)}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div>
                <input
                  type="text"
                  list="product-suggestions"
                  value={item.productName}
                  onChange={(e) => handleProductNameChange(idx, e.target.value)}
                  placeholder="Nhập hoặc chọn tên hàng..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-600"
                />
                {item.priceHint && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-teal-700">
                    <Sparkles className="h-3 w-3" />
                    <span>{item.priceHint}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Số lượng
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      updateItemField(idx, 'quantity', Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center font-semibold text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>
                <CurrencyInput
                  label="Giá bán"
                  value={item.sellPrice}
                  onChange={(v) => updateItemField(idx, 'sellPrice', v)}
                />
                <CurrencyInput
                  label="Giá gốc"
                  value={item.costPrice}
                  onChange={(v) => updateItemField(idx, 'costPrice', v)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-xs">
                <span className="text-slate-500">
                  Thành tiền:{' '}
                  <strong className="text-slate-900">
                    {formatVND(item.sellPrice * item.quantity)}
                  </strong>
                </span>
                <span className="text-slate-500">
                  Lãi:{' '}
                  <strong className="text-emerald-700">
                    {formatVND((item.sellPrice - item.costPrice) * item.quantity)}
                  </strong>
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Thanh toán ngay nếu tạo mới */}
        {!isEditing && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <CurrencyInput
              label="Khách thanh toán ngay (nếu có)"
              value={paidNow}
              onChange={setPaidNow}
              helperText={
                totalAmount > 0
                  ? `Tổng cần thu (gồm nợ cũ): ${formatVND(totalAmount + previousDebt)}`
                  : undefined
              }
            />
          </div>
        )}

        {/* Tổng kết nổi bật */}
        <div className="rounded-2xl bg-teal-900 p-4 text-white shadow-sm">
          <div className="flex justify-between text-xs text-teal-100">
            <span>Tổng tiền hàng:</span>
            <span className="font-semibold text-white">{formatVND(totalAmount)}</span>
          </div>
          <div className="mt-1 flex justify-between text-xs text-teal-100">
            <span>Lãi dự kiến:</span>
            <span className="font-semibold text-emerald-300">{formatVND(totalProfit)}</span>
          </div>
          {!isEditing && (
            <div className="mt-2 flex justify-between border-t border-teal-700 pt-2 text-sm font-bold">
              <span>Còn lại sau đơn này:</span>
              <span>{formatVND(totalAmount + previousDebt - paidNow)}</span>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
