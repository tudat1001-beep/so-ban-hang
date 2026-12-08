import React, { useMemo, useState } from 'react';
import { Search, UserPlus, ChevronRight, X } from 'lucide-react';
import { Customer, CustomerDebtSummary, InvoiceComputed } from '../types/models';
import { formatDateVN, formatVND, generateId } from '../utils/format';

interface DebtTabProps {
  summaries: CustomerDebtSummary[];
  totalAllDebt: number;
  invoices: InvoiceComputed[];
  onSelectInvoice: (inv: InvoiceComputed) => void;
  onAddCustomer: (customer: Customer) => void;
}

export const DebtTab: React.FC<DebtTabProps> = ({
  summaries,
  totalAllDebt,
  invoices,
  onSelectInvoice,
  onAddCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter(
      (s) =>
        s.customer.name.toLowerCase().includes(q) ||
        s.customer.note.toLowerCase().includes(q)
    );
  }, [summaries, search]);

  const selectedSummary = summaries.find((s) => s.customer.id === selectedCustomerId);
  const selectedInvoices = useMemo(
    () => invoices.filter((i) => i.customerId === selectedCustomerId),
    [invoices, selectedCustomerId]
  );

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddCustomer({
      id: generateId('kh'),
      name: name.trim(),
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    });
    setName('');
    setNote('');
    setShowAddCustomer(false);
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Thẻ tổng dư nợ toàn bộ */}
      <div className="rounded-2xl bg-gradient-to-br from-teal-800 to-teal-950 p-4 text-white shadow-sm">
        <div className="text-xs font-medium text-teal-200">Tổng dư nợ phải thu</div>
        <div className="mt-1 text-2xl font-extrabold tracking-tight">
          {formatVND(totalAllDebt)}
        </div>
        <div className="mt-1 text-[11px] text-teal-200">
          {summaries.filter((s) => s.debt > 0).length} khách đang còn nợ / {summaries.length} khách hàng
        </div>
      </div>

      {/* Tìm kiếm + Thêm khách */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên khách hàng..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm outline-none focus:border-teal-600"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAddCustomer(true)}
          className="flex items-center gap-1.5 rounded-2xl bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs active:scale-95"
        >
          <UserPlus className="h-4 w-4" />
          <span>Thêm KH</span>
        </button>
      </div>

      {/* Danh sách khách hàng */}
      <div className="space-y-2">
        {filtered.map((item) => (
          <button
            key={item.customer.id}
            type="button"
            onClick={() => setSelectedCustomerId(item.customer.id)}
            className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs active:scale-[0.99]"
          >
            <div className="min-w-0 flex-1 pr-3">
              <div className="truncate text-sm font-bold text-slate-900">
                {item.customer.name}
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {item.invoiceCount} đơn hàng
                {item.lastInvoiceDate ? ` • Gần nhất ${formatDateVN(item.lastInvoiceDate)}` : ''}
              </div>
              {item.customer.note && (
                <div className="mt-0.5 truncate text-[11px] text-slate-400">
                  {item.customer.note}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="text-right">
                <div
                  className={`text-sm font-extrabold ${
                    item.debt > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatVND(item.debt)}
                </div>
                <div className="text-[10px] text-slate-400">Dư nợ</div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-300" />
            </div>
          </button>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-400">
            Không tìm thấy khách hàng nào
          </div>
        )}
      </div>

      {/* Modal chi tiết công nợ 1 khách hàng */}
      {selectedSummary && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50">
          <div className="safe-bottom flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-slate-50 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5 rounded-t-3xl">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedSummary.customer.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Tổng mua: {formatVND(selectedSummary.totalSales)} • Đã trả:{' '}
                  {formatVND(selectedSummary.totalPaid)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {selectedInvoices.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Khách hàng này chưa có hóa đơn nào
                </p>
              ) : (
                selectedInvoices.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId(null);
                      onSelectInvoice(inv);
                    }}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Ngày {formatDateVN(inv.date)}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Tiền hàng: {formatVND(inv.totalAmount)} • Đã trả:{' '}
                        {formatVND(inv.paidAmount)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`text-sm font-bold ${
                          inv.remaining > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {inv.remaining > 0 ? `Nợ ${formatVND(inv.remaining)}` : 'Đã đủ'}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal thêm khách hàng */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50">
          <form
            onSubmit={handleCreateCustomer}
            className="safe-bottom w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Thêm khách hàng mới</h3>
              <button
                type="button"
                onClick={() => setShowAddCustomer(false)}
                className="text-sm text-slate-500"
              >
                Đóng
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Tên khách hàng *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
            <input
              type="text"
              placeholder="Ghi chú (SĐT, địa chỉ...)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white"
            >
              Lưu khách hàng
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
