import React, { useMemo, useState } from 'react';
import { TrendingUp, Wallet, Package, CalendarRange } from 'lucide-react';
import { InvoiceComputed } from '../types/models';
import { computeStatsByDateRange } from '../utils/calculations';
import { formatVND, todayISO } from '../utils/format';

interface StatsTabProps {
  invoices: InvoiceComputed[];
}

function startOfMonthISO(offsetMonths = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMonths, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

function endOfMonthISO(offsetMonths = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMonths + 1, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const StatsTab: React.FC<StatsTabProps> = ({ invoices }) => {
  const [fromDate, setFromDate] = useState(startOfMonthISO(-1));
  const [toDate, setToDate] = useState(todayISO());

  const stats = useMemo(
    () => computeStatsByDateRange(invoices, fromDate, toDate),
    [invoices, fromDate, toDate]
  );

  const profitMargin =
    stats.totalRevenue > 0
      ? ((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)
      : '0';

  const applyPreset = (preset: 'today' | 'thisMonth' | 'lastMonth' | 'all') => {
    const today = todayISO();
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (preset === 'thisMonth') {
      setFromDate(startOfMonthISO(0));
      setToDate(today);
    } else if (preset === 'lastMonth') {
      setFromDate(startOfMonthISO(-1));
      setToDate(endOfMonthISO(-1));
    } else {
      setFromDate('');
      setToDate('');
    }
  };

  return (
    <div className="space-y-2.5 pb-24">
      {/* Bộ lọc mốc thống kê gọn */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
            <CalendarRange className="h-3.5 w-3.5 text-teal-700" />
            <span>Mốc thống kê</span>
          </div>
          <div className="flex gap-1">
            {[
              { id: 'today', label: 'Nay' },
              { id: 'thisMonth', label: 'Tháng này' },
              { id: 'lastMonth', label: 'Tháng trước' },
              { id: 'all', label: 'Tất cả' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  applyPreset(p.id as 'today' | 'thisMonth' | 'lastMonth' | 'all')
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700 active:bg-teal-50 active:text-teal-800"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">
              Từ ngày
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">
              Đến ngày
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium outline-none focus:border-teal-600"
            />
          </div>
        </div>
      </div>

      {/* 3 thẻ KPI tổng hợp gọn */}
      <div className="space-y-1.5 tabular-nums">
        <div className="rounded-xl bg-gradient-to-br from-teal-700 to-teal-900 p-3 text-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-teal-100">
              Doanh thu ({stats.filtered.length} đơn)
            </span>
            <Wallet className="h-3.5 w-3.5 text-teal-200" />
          </div>
          <div className="mt-0.5 text-lg font-extrabold">{formatVND(stats.totalRevenue)}</div>
          <div className="text-[10px] text-teal-200">
            Thực thu: {formatVND(stats.totalPaid)}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Tổng vốn</span>
              <Package className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="mt-0.5 text-sm font-bold text-slate-900">
              {formatVND(stats.totalCost)}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 shadow-xs">
            <div className="flex items-center justify-between text-[11px] text-emerald-700">
              <span>Tổng lãi ({profitMargin}%)</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="mt-0.5 text-sm font-extrabold text-emerald-700">
              {formatVND(stats.totalProfit)}
            </div>
          </div>
        </div>
      </div>

      {/* Bảng chi tiết theo tháng vừa khít màn hình */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-3 py-2">
          <h3 className="text-xs font-bold text-slate-800">Chi tiết theo tháng</h3>
        </div>

        {stats.monthlyStats.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Không có dữ liệu trong khoảng thời gian đã chọn
          </div>
        ) : (
          <table className="w-full table-fixed text-left text-[11px] tabular-nums">
            <thead className="bg-slate-50 text-[10px] font-semibold text-slate-500">
              <tr>
                <th className="w-[24%] px-2.5 py-2">Tháng</th>
                <th className="w-[27%] px-1.5 py-2 text-right">Doanh thu</th>
                <th className="w-[25%] px-1.5 py-2 text-right">Vốn</th>
                <th className="w-[24%] px-2.5 py-2 text-right">Lãi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.monthlyStats.map((m) => (
                <tr key={m.sortKey}>
                  <td className="px-2.5 py-2 font-bold text-slate-800">
                    {m.monthKey}
                    <span className="ml-0.5 text-[9px] font-normal text-slate-400">
                      ({m.invoiceCount})
                    </span>
                  </td>
                  <td className="px-1.5 py-2 text-right font-semibold text-slate-900">
                    {formatVND(m.revenue, false)}
                  </td>
                  <td className="px-1.5 py-2 text-right text-slate-500">
                    {formatVND(m.cost, false)}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-emerald-700">
                    {formatVND(m.profit, false)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
