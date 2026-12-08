import React, { useMemo, useState } from 'react';
import { Search, ChevronRight, Calendar, LayoutList, Table2, Plus } from 'lucide-react';
import { InvoiceComputed } from '../types/models';
import { formatDateVN, formatVND } from '../utils/format';

interface InvoicesTabProps {
  invoices: InvoiceComputed[];
  onSelectInvoice: (invoice: InvoiceComputed) => void;
  onCreateNew: () => void;
}

export const InvoicesTab: React.FC<InvoicesTabProps> = ({
  invoices,
  onSelectInvoice,
  onCreateNew,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'debt' | 'paid'>('all');
  const [layout, setLayout] = useState<'card' | 'table'>('card');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filter === 'debt' && inv.remaining <= 0) return false;
      if (filter === 'paid' && inv.remaining > 0) return false;
      if (!q) return true;
      const matchCustomer = inv.customerName.toLowerCase().includes(q);
      const matchNote = inv.note.toLowerCase().includes(q);
      const matchItem = inv.items.some((it) => it.productName.toLowerCase().includes(q));
      return matchCustomer || matchNote || matchItem;
    });
  }, [invoices, search, filter]);

  // Group theo Ngày bán giảm dần giống AppSheet
  const groupedByDate = useMemo(() => {
    const map = new Map<string, InvoiceComputed[]>();
    for (const inv of filtered) {
      const list = map.get(inv.date) ?? [];
      list.push(inv);
      map.set(inv.date, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  return (
    <div className="space-y-3 pb-24">
      {/* Thanh tìm kiếm + nút Bán hàng phía trên giống tab Sản phẩm */}
      <div className="sticky top-0 z-10 space-y-1.5 bg-slate-50/95 pt-0.5 pb-1.5 backdrop-blur-xs">
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm khách, tên hàng..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-900 shadow-xs outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Bán hàng</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto">
            {[
              { id: 'all', label: `Tất cả (${invoices.length})` },
              {
                id: 'debt',
                label: `Còn nợ (${invoices.filter((i) => i.remaining > 0).length})`,
              },
              {
                id: 'paid',
                label: `Đã đủ (${invoices.filter((i) => i.remaining <= 0).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as 'all' | 'debt' | 'paid')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLayout((l) => (l === 'card' ? 'table' : 'card'))}
            className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600"
            title="Đổi kiểu hiển thị Thẻ / Bảng"
          >
            {layout === 'card' ? (
              <>
                <Table2 className="h-3.5 w-3.5" />
                <span>Bảng</span>
              </>
            ) : (
              <>
                <LayoutList className="h-3.5 w-3.5" />
                <span>Thẻ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Danh sách nhóm theo ngày */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-400">
          Chưa có hóa đơn nào phù hợp. Bấm <strong>+ Thêm mới</strong> để tạo đơn!
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([date, dayInvoices]) => {
            const dayTotal = dayInvoices.reduce((s, i) => s + i.totalAmount, 0);
            return (
              <div key={date} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-teal-700" />
                    <span>{formatDateVN(date)}</span>
                    <span className="font-normal text-slate-400">
                      ({dayInvoices.length} đơn)
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-teal-700">
                    {formatVND(dayTotal)}
                  </span>
                </div>

                {layout === 'table' ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full table-fixed text-left text-[11px] tabular-nums">
                      <thead className="bg-slate-50 text-[10px] font-semibold text-slate-500">
                        <tr>
                          <th className="w-[34%] px-2 py-1.5">Khách hàng</th>
                          <th className="w-[23%] px-1.5 py-1.5 text-right">Tổng</th>
                          <th className="w-[23%] px-1.5 py-1.5 text-right">Còn lại</th>
                          <th className="w-[20%] px-2 py-1.5 text-right">Lãi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dayInvoices.map((inv) => (
                          <tr
                            key={inv.id}
                            onClick={() => onSelectInvoice(inv)}
                            className="cursor-pointer active:bg-teal-50"
                          >
                            <td className="truncate px-2 py-2 font-semibold text-slate-900">
                              {inv.customerName}
                            </td>
                            <td className="px-1.5 py-2 text-right text-slate-800">
                              {formatVND(inv.totalAmount, false)}
                            </td>
                            <td
                              className={`px-1.5 py-2 text-right font-bold ${
                                inv.remaining > 0 ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {inv.remaining > 0 ? formatVND(inv.remaining, false) : 'Đủ'}
                            </td>
                            <td className="px-2 py-2 text-right font-medium text-emerald-700">
                              +{formatVND(inv.profit, false)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {dayInvoices.map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-left shadow-xs transition active:scale-[0.99]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-bold text-slate-900">
                              {inv.customerName}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-slate-500">
                              {inv.items.length > 0
                                ? inv.items
                                    .map((it) => `${it.productName} (x${it.quantity})`)
                                    .join(', ')
                                : 'Chưa có mặt hàng'}
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                inv.remaining > 0
                                  ? 'bg-rose-50 text-rose-600'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {inv.remaining > 0 ? 'Còn nợ' : 'Đã đủ'}
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                          </div>
                        </div>

                        <div className="mt-2 grid grid-cols-4 gap-1 border-t border-slate-100 pt-1.5 text-[11px] tabular-nums">
                          <div>
                            <div className="text-[9px] text-slate-400">Tiền hàng</div>
                            <div className="font-semibold text-slate-800">
                              {formatVND(inv.totalAmount, false)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">Đã trả</div>
                            <div className="font-semibold text-emerald-700">
                              {formatVND(inv.paidAmount, false)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">Còn lại</div>
                            <div
                              className={`font-bold ${
                                inv.remaining > 0 ? 'text-rose-600' : 'text-slate-700'
                              }`}
                            >
                              {formatVND(inv.remaining, false)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[9px] text-slate-400">Lãi</div>
                            <div className="font-bold text-emerald-700">
                              +{formatVND(inv.profit, false)}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
