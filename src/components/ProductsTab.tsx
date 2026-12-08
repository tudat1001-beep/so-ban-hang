import React, { useMemo, useState } from 'react';
import { Search, Plus, Edit3, Trash2, TrendingUp, TrendingDown } from 'lucide-react';
import { Product, ProductProfitSummary } from '../types/models';
import { formatVND, generateId } from '../utils/format';
import { CurrencyInput } from './CurrencyInput';

interface ProductsTabProps {
  summaries: ProductProfitSummary[];
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({
  summaries,
  totalRevenue,
  totalCost,
  totalProfit,
  onSaveProduct,
  onDeleteProduct,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'profit' | 'sold' | 'name'>('profit');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [costPrice, setCostPrice] = useState(0);
  const [sellPrice, setSellPrice] = useState(0);
  const [unit, setUnit] = useState('Cái');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? summaries.filter(
          (s) =>
            s.product.name.toLowerCase().includes(q) ||
            s.product.note.toLowerCase().includes(q)
        )
      : [...summaries];

    if (sortBy === 'sold') {
      list.sort((a, b) => b.soldQty - a.soldQty);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.product.name.localeCompare(b.product.name, 'vi'));
    } else {
      list.sort((a, b) => b.profit - a.profit);
    }
    return list;
  }, [summaries, search, sortBy]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setCostPrice(0);
    setSellPrice(0);
    setUnit('Cái');
    setNote('');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCostPrice(p.costPrice);
    setSellPrice(p.sellPrice);
    setUnit(p.unit || 'Cái');
    setNote(p.note || '');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveProduct({
      id: editing && !editing.id.startsWith('auto_') ? editing.id : generateId('sp'),
      name: name.trim(),
      costPrice,
      sellPrice,
      unit: unit.trim() || 'Cái',
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-2.5 pb-24">
      {/* Thẻ tổng quan lãi lỗ sản phẩm gọn */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-gradient-to-br from-teal-800 to-teal-950 p-2.5 text-white shadow-xs">
        <div>
          <div className="text-[10px] text-teal-200">Doanh thu SP</div>
          <div className="text-xs font-bold tabular-nums">{formatVND(totalRevenue, false)}</div>
        </div>
        <div>
          <div className="text-[10px] text-teal-200">Tiền vốn</div>
          <div className="text-xs font-bold tabular-nums text-teal-100">
            {formatVND(totalCost, false)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-teal-200">Lãi ròng</div>
          <div
            className={`text-xs font-extrabold tabular-nums ${
              totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {totalProfit >= 0 ? '+' : ''}
            {formatVND(totalProfit, false)}
          </div>
        </div>
      </div>

      {/* Tìm kiếm + Thêm SP */}
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm sản phẩm..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs outline-none focus:border-teal-600"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="flex shrink-0 items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm SP</span>
        </button>
      </div>

      {/* Sắp xếp nhanh */}
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="text-slate-400">Xếp theo:</span>
        {[
          { id: 'profit', label: 'Lãi cao' },
          { id: 'sold', label: 'Bán chạy' },
          { id: 'name', label: 'Tên A-Z' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSortBy(s.id as 'profit' | 'sold' | 'name')}
            className={`rounded-full px-2.5 py-0.5 font-medium ${
              sortBy === s.id
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Danh sách sản phẩm gọn, đủ thông tin */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Chưa có sản phẩm nào. Bấm <strong>+ Thêm SP</strong> hoặc lập hóa đơn mới.
          </div>
        ) : (
          filtered.map(({ product, soldQty, revenue, cost, profit, marginPercent }) => {
            const unitProfit = product.sellPrice - product.costPrice;
            const isLoss = profit < 0 || unitProfit < 0;
            return (
              <div key={product.id} className="p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-bold text-slate-900">
                        {product.name}
                      </span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        Đã bán: {soldQty} {product.unit || 'Cái'}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                      <span>
                        Vốn: <strong className="text-slate-700">{formatVND(product.costPrice, false)}</strong>
                      </span>
                      <span>
                        Bán: <strong className="text-slate-900">{formatVND(product.sellPrice, false)}</strong>
                      </span>
                      <span className={unitProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                        Lãi/sp: {unitProfit >= 0 ? '+' : ''}
                        {formatVND(unitProfit, false)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                      aria-label="Sửa sản phẩm"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {!product.id.startsWith('auto_') && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Xóa "${product.name}" khỏi danh mục?`))
                            onDeleteProduct(product.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Xóa sản phẩm"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Dòng tổng lãi/lỗ thực tế từ bán hàng */}
                {soldQty > 0 && (
                  <div className="mt-1.5 flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 text-[11px] tabular-nums">
                    <span className="text-slate-500">
                      Thu: <strong className="text-slate-800">{formatVND(revenue, false)}</strong>
                      {' • '}Vốn: {formatVND(cost, false)}
                    </span>
                    <span
                      className={`flex items-center gap-0.5 font-bold ${
                        isLoss ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {isLoss ? (
                        <TrendingDown className="h-3 w-3" />
                      ) : (
                        <TrendingUp className="h-3 w-3" />
                      )}
                      {profit >= 0 ? '+' : ''}
                      {formatVND(profit, false)} ({marginPercent.toFixed(0)}%)
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sheet Thêm / Sửa sản phẩm */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50">
          <form
            onSubmit={handleSubmit}
            className="safe-bottom w-full max-w-lg space-y-2.5 rounded-t-3xl bg-white p-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editing && !editing.id.startsWith('auto_')
                  ? 'Sửa sản phẩm'
                  : 'Lưu vào Danh mục sản phẩm'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs font-medium text-slate-500"
              >
                Đóng
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Tên sản phẩm *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: iPhone 15 Pro 256GB"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <CurrencyInput
                label="Giá vốn (nhập)"
                value={costPrice}
                onChange={setCostPrice}
              />
              <CurrencyInput
                label="Giá bán mặc định"
                value={sellPrice}
                onChange={setSellPrice}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Đơn vị
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Máy / Cái"
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Ghi chú
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Phân loại, bảo hành..."
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 px-3 py-1.5 text-xs">
              Lãi dự kiến/sp:{' '}
              <strong
                className={
                  sellPrice - costPrice >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }
              >
                {sellPrice - costPrice >= 0 ? '+' : ''}
                {formatVND(sellPrice - costPrice)}
              </strong>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white"
            >
              Lưu sản phẩm
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
