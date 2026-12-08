import React, { useMemo, useState } from 'react';
import { Search, Plus, Trash2, X } from 'lucide-react';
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
    <div className="space-y-2 pb-24">
      {/* Thẻ tổng quan lãi lỗ sản phẩm gọn */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-gradient-to-br from-teal-800 to-teal-950 p-2.5 text-white shadow-xs tabular-nums">
        <div>
          <div className="text-[10px] text-teal-200">Doanh thu SP</div>
          <div className="text-xs font-bold">{formatVND(totalRevenue, false)}</div>
        </div>
        <div>
          <div className="text-[10px] text-teal-200">Tiền vốn</div>
          <div className="text-xs font-bold text-teal-100">
            {formatVND(totalCost, false)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-teal-200">Lãi ròng</div>
          <div
            className={`text-xs font-extrabold ${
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
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs outline-none focus:border-teal-600"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm SP</span>
        </button>
      </div>

      {/* Sắp xếp nhanh */}
      <div className="flex items-center gap-1.5 text-[10px]">
        <span className="text-slate-400">Xếp:</span>
        {[
          { id: 'profit', label: 'Lãi cao' },
          { id: 'sold', label: 'Bán chạy' },
          { id: 'name', label: 'Tên A-Z' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSortBy(s.id as 'profit' | 'sold' | 'name')}
            className={`rounded-full px-2 py-0.5 font-medium ${
              sortBy === s.id
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Bảng sản phẩm nền trắng kẻ ô lưới sắc nét */}
      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Chưa có sản phẩm nào. Bấm <strong>+ Thêm SP</strong> hoặc lập hóa đơn mới.
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse border border-slate-500 text-left text-[11px] tabular-nums">
            <thead>
              <tr className="bg-white font-bold text-slate-950">
                <th className="w-[37%] border border-slate-500 px-1.5 py-1.5">
                  Tên sản phẩm (SL)
                </th>
                <th className="w-[21%] border border-slate-500 px-1 py-1.5 text-right">
                  Vốn
                </th>
                <th className="w-[21%] border border-slate-500 px-1 py-1.5 text-right">
                  Bán
                </th>
                <th className="w-[21%] border border-slate-500 px-1.5 py-1.5 text-right">
                  Tổng lãi
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ product, soldQty, profit }) => {
                const unitProfit = product.sellPrice - product.costPrice;
                const isLoss = profit < 0 || (soldQty === 0 && unitProfit < 0);
                return (
                  <tr
                    key={product.id}
                    onClick={() => openEdit(product)}
                    className="cursor-pointer bg-white active:bg-slate-50"
                  >
                    <td className="border border-slate-500 px-1.5 py-1.5">
                      <div className="truncate font-semibold text-slate-950">
                        {product.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Đã bán: <strong className="text-slate-800">{soldQty}</strong>{' '}
                        {product.unit || 'Cái'}
                      </div>
                    </td>
                    <td className="border border-slate-500 px-1 py-1.5 text-right text-slate-800">
                      {formatVND(product.costPrice, false)}
                    </td>
                    <td className="border border-slate-500 px-1 py-1.5 text-right font-medium text-slate-950">
                      {formatVND(product.sellPrice, false)}
                    </td>
                    <td className="border border-slate-500 px-1.5 py-1.5 text-right">
                      <div
                        className={`font-bold ${
                          isLoss ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {soldQty > 0
                          ? `${profit >= 0 ? '+' : ''}${formatVND(profit, false)}`
                          : `${unitProfit >= 0 ? '+' : ''}${formatVND(unitProfit, false)}`}
                      </div>
                      {soldQty === 0 && (
                        <div className="text-[9px] text-slate-400">lãi/sp</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Popup Thêm / Sửa sản phẩm */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-sm space-y-2.5 rounded-2xl bg-white p-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-900">
                {editing && !editing.id.startsWith('auto_')
                  ? 'Sửa sản phẩm'
                  : 'Lưu vào Danh mục sản phẩm'}
              </h3>
              <div className="flex items-center gap-1">
                {editing && !editing.id.startsWith('auto_') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Xóa "${editing.name}" khỏi danh mục?`)) {
                        onDeleteProduct(editing.id);
                        setShowForm(false);
                      }
                    }}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                    aria-label="Xóa sản phẩm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                Tên sản phẩm *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: iPhone 15 Pro 256GB"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium outline-none focus:border-teal-600"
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
                <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                  Đơn vị
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Máy / Cái"
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
                  Ghi chú
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Phân loại, bảo hành..."
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] tabular-nums">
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
              className="w-full rounded-xl bg-teal-700 py-2 text-xs font-bold text-white"
            >
              Lưu sản phẩm
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
