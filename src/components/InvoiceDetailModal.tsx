import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Edit3,
  FileText,
  ListChecks,
  Trash2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { AppDatabase, InvoiceComputed, InvoiceItem, Payment, StoreSettings } from '../types/models';
import { formatDateVN, formatVND, generateId, todayISO } from '../utils/format';
import { getAllProductSuggestions, getSuggestedPrices } from '../utils/calculations';
import { InvoiceReceiptCard } from './InvoiceReceiptCard';
import { CurrencyInput } from './CurrencyInput';

interface InvoiceDetailModalProps {
  db: AppDatabase;
  invoice: InvoiceComputed;
  settings: StoreSettings;
  onClose: () => void;
  onEdit: () => void;
  onDelete: (invoiceId: string) => void;
  onAddPayment: (payment: Payment) => void;
  onDeletePayment: (paymentId: string) => void;
  onAddItem: (item: InvoiceItem) => void;
  onDeleteItem: (itemId: string) => void;
}

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  db,
  invoice,
  settings,
  onClose,
  onEdit,
  onDelete,
  onAddPayment,
  onDeletePayment,
  onAddItem,
  onDeleteItem,
}) => {
  const [viewMode, setViewMode] = useState<'receipt' | 'details'>('receipt');
  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState(Math.max(0, invoice.remaining));
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');

  const [showItemForm, setShowItemForm] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemQtyText, setItemQtyText] = useState('1');
  const [itemSellPrice, setItemSellPrice] = useState(0);
  const [itemCostPrice, setItemCostPrice] = useState(0);
  const [itemHint, setItemHint] = useState<string | undefined>(undefined);

  const productSuggestions = useMemo(() => getAllProductSuggestions(db), [db]);

  const handleItemNameChange = (name: string) => {
    setItemName(name);
    const suggestion = getSuggestedPrices(db, name, invoice.customerId);
    if (suggestion) {
      setItemSellPrice(suggestion.sellPrice);
      setItemCostPrice(suggestion.costPrice);
      setItemHint(suggestion.source);
    } else {
      setItemHint(undefined);
    }
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      alert('Vui lòng nhập tên hàng');
      return;
    }
    onAddItem({
      id: generateId('it'),
      invoiceId: invoice.id,
      productName: itemName.trim(),
      quantity: Math.max(1, Number(itemQtyText) || 1),
      sellPrice: itemSellPrice || 0,
      costPrice: itemCostPrice || 0,
      date: invoice.date,
    });
    setItemName('');
    setItemQtyText('1');
    setItemSellPrice(0);
    setItemCostPrice(0);
    setItemHint(undefined);
    setShowItemForm(false);
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) {
      alert('Vui lòng nhập số tiền lớn hơn 0');
      return;
    }
    onAddPayment({
      id: generateId('pm'),
      invoiceId: invoice.id,
      date: payDate,
      amount: payAmount,
      note: payNote.trim() || 'Thanh toán',
    });
    setShowPayForm(false);
    setPayNote('');
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-50">
      {/* Header */}
      <div className="no-print flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Quay lại</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
            aria-label="Sửa hóa đơn"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Xóa hóa đơn này và toàn bộ mặt hàng/thanh toán liên quan?')) {
                onDelete(invoice.id);
              }
            }}
            className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
            aria-label="Xóa hóa đơn"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Chuyển đổi tab Phiếu hóa đơn / Chi tiết vốn lãi */}
      <div className="no-print flex gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <button
          type="button"
          onClick={() => setViewMode('receipt')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            viewMode === 'receipt'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Phiếu gửi khách</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('details')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            viewMode === 'details'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <ListChecks className="h-4 w-4" />
          <span>Bán hàng ({invoice.items.length}) & Thu tiền</span>
        </button>
      </div>

      {/* Nội dung cuộn */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-28">
        {viewMode === 'receipt' ? (
          <InvoiceReceiptCard invoice={invoice} settings={settings} />
        ) : (
          <div className="space-y-4">
            {/* Tổng quan tài chính nội bộ */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Tổng tiền hàng</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {formatVND(invoice.totalAmount)}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Tổng vốn</div>
                <div className="mt-0.5 text-base font-bold text-slate-700">
                  {formatVND(invoice.totalCost)}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-[11px] text-emerald-700">Lãi đơn này</div>
                <div className="mt-0.5 text-base font-extrabold text-emerald-700">
                  {formatVND(invoice.profit)}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                <div className="text-[11px] text-rose-700">Còn lại phải thu</div>
                <div className="mt-0.5 text-base font-extrabold text-rose-600">
                  {formatVND(invoice.remaining)}
                </div>
              </div>
            </div>

            {/* Lịch sử thanh toán */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">
                  Lịch sử thanh toán ({invoice.payments.length})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setPayAmount(Math.max(0, invoice.remaining));
                    setShowPayForm(true);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thu tiền</span>
                </button>
              </div>

              {invoice.payments.length === 0 ? (
                <p className="py-3 text-center text-xs text-slate-400">
                  Chưa có lần thanh toán nào
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {invoice.payments.map((pm) => (
                    <div key={pm.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="text-sm font-bold text-emerald-700">
                          +{formatVND(pm.amount)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateVN(pm.date)}
                          {pm.note ? ` • ${pm.note}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Xóa khoản thanh toán này?')) onDeletePayment(pm.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chi tiết bán hàng (mặt hàng trong hóa đơn) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">
                  Bán hàng ({invoice.items.length} mặt hàng)
                </h4>
                <button
                  type="button"
                  onClick={() => setShowItemForm(true)}
                  className="flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm hàng</span>
                </button>
              </div>
              {invoice.items.length === 0 ? (
                <p className="py-3 text-center text-xs text-slate-400">
                  Chưa có mặt hàng nào
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {invoice.items.map((it) => {
                    const rowProfit = (it.sellPrice - it.costPrice) * it.quantity;
                    return (
                      <div key={it.id} className="flex items-center justify-between py-2 text-xs">
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="font-semibold text-slate-800">
                            {it.productName} (x{it.quantity})
                          </div>
                          <div className="mt-0.5 flex gap-3 text-[11px] text-slate-500">
                            <span>Bán: {formatVND(it.sellPrice, false)}</span>
                            <span>Vốn: {formatVND(it.costPrice, false)}</span>
                            <span className="font-medium text-emerald-700">
                              Lãi: +{formatVND(rowProfit, false)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {formatVND(it.sellPrice * it.quantity, false)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Xóa "${it.productName}" khỏi đơn?`))
                                onDeleteItem(it.id);
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Nút Thanh toán nổi bật dưới đáy (Prominent Action giống AppSheet) */}
      <div className="no-print safe-bottom fixed right-0 bottom-0 left-0 border-t border-slate-200 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => {
            setPayAmount(Math.max(0, invoice.remaining));
            setShowPayForm(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99]"
        >
          <Banknote className="h-5 w-5" />
          <span>
            {invoice.remaining > 0
              ? `Thanh toán (Còn ${formatVND(invoice.remaining)})`
              : 'Thêm thanh toán'}
          </span>
        </button>
      </div>

      {/* Bottom Sheet nhập thanh toán */}
      {showPayForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50">
          <form
            onSubmit={handlePaySubmit}
            className="safe-bottom w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Ghi nhận thanh toán
              </h3>
              <button
                type="button"
                onClick={() => setShowPayForm(false)}
                className="text-sm font-medium text-slate-500"
              >
                Đóng
              </button>
            </div>

            <CurrencyInput
              label="Số tiền khách trả"
              value={payAmount}
              onChange={setPayAmount}
              helperText={`Còn lại hiện tại: ${formatVND(invoice.remaining)}`}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Ngày trả
                </label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Ghi chú
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="VD: Chuyển khoản..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white active:scale-[0.99]"
            >
              Xác nhận thu tiền
            </button>
          </form>
        </div>
      )}

      {/* Bottom Sheet thêm nhanh mặt hàng (Bán hàng) */}
      {showItemForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50">
          <form
            onSubmit={handleAddItemSubmit}
            className="safe-bottom w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Thêm mặt hàng bán</h3>
              <button
                type="button"
                onClick={() => setShowItemForm(false)}
                className="text-sm font-medium text-slate-500"
              >
                Đóng
              </button>
            </div>

            <datalist id="detail-product-suggestions">
              {productSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            <div>
              <input
                type="text"
                list="detail-product-suggestions"
                value={itemName}
                onChange={(e) => handleItemNameChange(e.target.value)}
                placeholder="Nhập hoặc chọn tên hàng..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-teal-600"
                required
              />
              {itemHint && (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-teal-700">
                  <Sparkles className="h-3 w-3" />
                  <span>{itemHint}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Số lượng
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={itemQtyText}
                  onChange={(e) => setItemQtyText(e.target.value.replace(/[^\d]/g, ''))}
                  onBlur={() => {
                    if (!itemQtyText || Number(itemQtyText) < 1) setItemQtyText('1');
                  }}
                  placeholder="1"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-center font-semibold outline-none focus:border-teal-600"
                />
              </div>
              <CurrencyInput
                label="Giá bán"
                value={itemSellPrice}
                onChange={setItemSellPrice}
              />
              <CurrencyInput
                label="Giá gốc"
                value={itemCostPrice}
                onChange={setItemCostPrice}
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white active:scale-[0.99]"
            >
              Thêm vào hóa đơn
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
