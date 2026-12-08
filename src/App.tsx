import { useMemo, useState } from 'react';
import {
  BarChart3,
  ReceiptText,
  Users,
  Package,
  Plus,
  Settings,
  RefreshCw,
} from 'lucide-react';
import {
  AppDatabase,
  Customer,
  Invoice,
  InvoiceComputed,
  InvoiceItem,
  Payment,
  Product,
  StoreSettings,
  SyncConfig,
} from './types/models';
import {
  clearAllDataKeepingSettings,
  loadDatabase,
  loadSyncConfig,
  saveDatabase,
  saveSyncConfig,
} from './services/storage';
import { createSampleDatabase } from './data/sampleData';
import {
  computeCustomerDebts,
  computeInvoices,
  computeProductProfits,
} from './utils/calculations';
import { pushToGoogleSheets, pushToSupabase } from './services/sync';
import { InvoicesTab } from './components/InvoicesTab';
import { DebtTab } from './components/DebtTab';
import { StatsTab } from './components/StatsTab';
import { ProductsTab } from './components/ProductsTab';
import { InvoiceDetailModal } from './components/InvoiceDetailModal';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import { SettingsModal } from './components/SettingsModal';
import { generateId } from './utils/format';

type ActiveTab = 'stats' | 'invoices' | 'products' | 'debt';

export function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [activeTab, setActiveTab] = useState<ActiveTab>('invoices');

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceComputed | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const computedInvoices = useMemo(() => computeInvoices(db), [db]);
  const { summaries: debtSummaries, totalAllDebt } = useMemo(
    () => computeCustomerDebts(db, computedInvoices),
    [db, computedInvoices]
  );
  const productStats = useMemo(() => computeProductProfits(db), [db]);

  const selectedInvoice = useMemo(
    () => computedInvoices.find((i) => i.id === selectedInvoiceId) || null,
    [computedInvoices, selectedInvoiceId]
  );

  const commitDb = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDatabase(next);
      return next;
    });
  };

  const handleSaveInvoice = (payload: {
    invoice: Invoice;
    items: InvoiceItem[];
    initialPayment?: Payment;
    newCustomer?: Customer;
  }) => {
    commitDb((prev) => {
      const customers = payload.newCustomer
        ? [...prev.customers, payload.newCustomer]
        : prev.customers;

      const exists = prev.invoices.some((i) => i.id === payload.invoice.id);
      const invoices = exists
        ? prev.invoices.map((i) => (i.id === payload.invoice.id ? payload.invoice : i))
        : [...prev.invoices, payload.invoice];

      const otherItems = prev.items.filter((it) => it.invoiceId !== payload.invoice.id);
      const items = [...otherItems, ...payload.items];

      const payments = payload.initialPayment
        ? [...prev.payments, payload.initialPayment]
        : prev.payments;

      // Tự động thêm sản phẩm mới vào danh mục nếu chưa có
      const existingNames = new Set(
        (prev.products ?? []).map((p) => p.name.trim().toLowerCase())
      );
      const newProducts: Product[] = [];
      for (const it of payload.items) {
        const key = it.productName.trim().toLowerCase();
        if (key && !existingNames.has(key)) {
          existingNames.add(key);
          newProducts.push({
            id: generateId('sp'),
            name: it.productName.trim(),
            costPrice: it.costPrice,
            sellPrice: it.sellPrice,
            unit: 'Cái',
            note: '',
            updatedAt: new Date().toISOString(),
          });
        }
      }

      return {
        ...prev,
        customers,
        products: [...(prev.products ?? []), ...newProducts],
        invoices,
        items,
        payments,
      };
    });

    setShowForm(false);
    setEditingInvoice(null);
    setSelectedInvoiceId(payload.invoice.id);
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    commitDb((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((i) => i.id !== invoiceId),
      items: prev.items.filter((it) => it.invoiceId !== invoiceId),
      payments: prev.payments.filter((p) => p.invoiceId !== invoiceId),
    }));
    setSelectedInvoiceId(null);
  };

  const handleAddPayment = (payment: Payment) => {
    commitDb((prev) => ({
      ...prev,
      payments: [...prev.payments, payment],
    }));
  };

  const handleDeletePayment = (paymentId: string) => {
    commitDb((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== paymentId),
    }));
  };

  const handleAddItem = (item: InvoiceItem) => {
    commitDb((prev) => {
      const existingNames = new Set(
        (prev.products ?? []).map((p) => p.name.trim().toLowerCase())
      );
      const key = item.productName.trim().toLowerCase();
      const extraProduct: Product[] =
        key && !existingNames.has(key)
          ? [
              {
                id: generateId('sp'),
                name: item.productName.trim(),
                costPrice: item.costPrice,
                sellPrice: item.sellPrice,
                unit: 'Cái',
                note: '',
                updatedAt: new Date().toISOString(),
              },
            ]
          : [];
      return {
        ...prev,
        products: [...(prev.products ?? []), ...extraProduct],
        items: [...prev.items, item],
      };
    });
  };

  const handleSaveProduct = (product: Product) => {
    commitDb((prev) => {
      const list = prev.products ?? [];
      const exists = list.some((p) => p.id === product.id);
      return {
        ...prev,
        products: exists
          ? list.map((p) => (p.id === product.id ? product : p))
          : [...list, product],
      };
    });
  };

  const handleDeleteProduct = (productId: string) => {
    commitDb((prev) => ({
      ...prev,
      products: (prev.products ?? []).filter((p) => p.id !== productId),
    }));
  };

  const handleDeleteItem = (itemId: string) => {
    commitDb((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== itemId),
    }));
  };

  const handleAddCustomer = (customer: Customer) => {
    commitDb((prev) => ({
      ...prev,
      customers: [...prev.customers, customer],
    }));
  };

  const handleUpdateSettings = (settings: StoreSettings) => {
    commitDb((prev) => ({ ...prev, settings }));
  };

  const handleUpdateSyncConfig = (next: SyncConfig) => {
    setSyncConfig(next);
    saveSyncConfig(next);
  };

  const handleQuickSync = async () => {
    if (syncConfig.mode === 'local') {
      setShowSettings(true);
      return;
    }
    try {
      setSyncing(true);
      if (syncConfig.mode === 'supabase') {
        await pushToSupabase(syncConfig, db);
      } else if (syncConfig.mode === 'gsheets') {
        await pushToGoogleSheets(syncConfig, db);
      }
      const updated = { ...syncConfig, lastSyncAt: new Date().toISOString() };
      handleUpdateSyncConfig(updated);
    } catch (err) {
      alert('Đồng bộ lỗi: ' + (err instanceof Error ? err.message : 'Không xác định'));
    } finally {
      setSyncing(false);
    }
  };

  const tabTitles: Record<ActiveTab, string> = {
    stats: 'Thống kê doanh số',
    invoices: 'Tổng hợp hóa đơn',
    products: 'Sản phẩm & Lãi lỗ',
    debt: 'Quản lý công nợ',
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-slate-50">
      {/* Header cố định gọn cho điện thoại */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
        <div className="min-w-0 pr-2">
          <h1 className="truncate text-sm font-extrabold text-slate-900">
            {tabTitles[activeTab]}
          </h1>
          <p className="truncate text-[10px] font-medium text-teal-700">
            {db.settings.name}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleQuickSync}
            disabled={syncing}
            title={
              syncConfig.mode === 'local'
                ? 'Chế độ lưu trên máy (bấm để cấu hình Cloud)'
                : `Đồng bộ lên ${syncConfig.mode}`
            }
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 active:scale-95"
          >
            <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin text-teal-700' : ''}`} />
            <span>{syncConfig.mode === 'local' ? 'Trên máy' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 active:scale-95"
            aria-label="Cài đặt cửa hàng"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className="flex-1 px-2.5 pt-2">
        {activeTab === 'invoices' && (
          <InvoicesTab
            invoices={computedInvoices}
            onSelectInvoice={(inv) => setSelectedInvoiceId(inv.id)}
          />
        )}
        {activeTab === 'products' && (
          <ProductsTab
            summaries={productStats.summaries}
            totalRevenue={productStats.totalRevenue}
            totalCost={productStats.totalCost}
            totalProfit={productStats.totalProfit}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )}
        {activeTab === 'debt' && (
          <DebtTab
            summaries={debtSummaries}
            totalAllDebt={totalAllDebt}
            invoices={computedInvoices}
            onSelectInvoice={(inv) => setSelectedInvoiceId(inv.id)}
            onAddCustomer={handleAddCustomer}
          />
        )}
        {activeTab === 'stats' && <StatsTab invoices={computedInvoices} />}
      </main>

      {/* Nút FAB Bán hàng / Tạo đơn mới nổi bật */}
      {activeTab === 'invoices' && (
        <button
          type="button"
          onClick={() => {
            setEditingInvoice(null);
            setShowForm(true);
          }}
          className="no-print fixed right-3.5 bottom-20 z-30 flex items-center gap-1 rounded-full bg-teal-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-teal-900/25 transition active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Bán hàng</span>
        </button>
      )}

      {/* Thanh điều hướng 4 tab dưới đáy gọn đẹp cho điện thoại */}
      <nav className="no-print fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-lg border-t border-slate-200 bg-white/95 backdrop-blur-md pb-[max(6px,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-4 gap-1 px-1.5 pt-1">
          {[
            { id: 'stats', label: 'Thống kê', icon: BarChart3 },
            { id: 'invoices', label: 'Hóa đơn', icon: ReceiptText },
            { id: 'products', label: 'Sản phẩm', icon: Package },
            { id: 'debt', label: 'Công nợ', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition active:scale-95 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Chi tiết hóa đơn */}
      {selectedInvoice && (
        <InvoiceDetailModal
          db={db}
          invoice={selectedInvoice}
          settings={db.settings}
          onClose={() => setSelectedInvoiceId(null)}
          onEdit={() => {
            setEditingInvoice(selectedInvoice);
            setShowForm(true);
          }}
          onDelete={handleDeleteInvoice}
          onAddPayment={handleAddPayment}
          onDeletePayment={handleDeletePayment}
          onAddItem={handleAddItem}
          onDeleteItem={handleDeleteItem}
        />
      )}

      {/* Form Tạo / Sửa hóa đơn */}
      {showForm && (
        <InvoiceFormModal
          db={db}
          computedInvoices={computedInvoices}
          editingInvoice={editingInvoice}
          onClose={() => {
            setShowForm(false);
            setEditingInvoice(null);
          }}
          onSave={handleSaveInvoice}
        />
      )}

      {/* Cài đặt & Cloud Sync */}
      {showSettings && (
        <SettingsModal
          db={db}
          syncConfig={syncConfig}
          onClose={() => setShowSettings(false)}
          onUpdateSettings={handleUpdateSettings}
          onUpdateSyncConfig={handleUpdateSyncConfig}
          onReplaceDatabase={(newDb) => {
            saveDatabase(newDb);
            setDb(newDb);
          }}
          onClearAllData={() => {
            const empty = clearAllDataKeepingSettings(db);
            setDb(empty);
            setSelectedInvoiceId(null);
          }}
          onResetSampleData={() => {
            const sample = createSampleDatabase();
            saveDatabase(sample);
            setDb(sample);
            setSelectedInvoiceId(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
