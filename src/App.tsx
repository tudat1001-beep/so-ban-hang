import { useMemo, useState } from 'react';
import {
  BarChart3,
  ReceiptText,
  Users,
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
import { computeCustomerDebts, computeInvoices } from './utils/calculations';
import { pushToGoogleSheets, pushToSupabase } from './services/sync';
import { InvoicesTab } from './components/InvoicesTab';
import { DebtTab } from './components/DebtTab';
import { StatsTab } from './components/StatsTab';
import { InvoiceDetailModal } from './components/InvoiceDetailModal';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import { SettingsModal } from './components/SettingsModal';

type ActiveTab = 'stats' | 'invoices' | 'debt';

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

      return { ...prev, customers, invoices, items, payments };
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
    commitDb((prev) => ({
      ...prev,
      items: [...prev.items, item],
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
    debt: 'Quản lý nợ',
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-slate-50">
      {/* Header cố định */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h1 className="text-base font-extrabold text-slate-900">{tabTitles[activeTab]}</h1>
          <p className="text-[11px] font-medium text-teal-700 truncate max-w-[230px]">
            {db.settings.name}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleQuickSync}
            disabled={syncing}
            title={
              syncConfig.mode === 'local'
                ? 'Chế độ lưu trên máy (bấm để cấu hình Cloud)'
                : `Đồng bộ lên ${syncConfig.mode}`
            }
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 active:scale-95"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-teal-700' : ''}`} />
            <span className="hidden sm:inline">
              {syncConfig.mode === 'local' ? 'Local' : 'Sync'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 active:scale-95"
            aria-label="Cài đặt cửa hàng"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className="flex-1 px-3.5 pt-3">
        {activeTab === 'invoices' && (
          <InvoicesTab
            invoices={computedInvoices}
            onSelectInvoice={(inv) => setSelectedInvoiceId(inv.id)}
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
          className="no-print fixed right-4 bottom-24 z-30 flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-900/25 transition active:scale-95"
        >
          <Plus className="h-5 w-5" />
          <span>Bán hàng</span>
        </button>
      )}

      {/* Thanh điều hướng 3 tab dưới đáy giống AppSheet, vùng chạm lớn dễ bấm trên điện thoại */}
      <nav className="no-print fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-lg border-t border-slate-200 bg-white/95 backdrop-blur-md pb-[max(8px,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-3 gap-1 px-2 pt-1.5">
          {[
            { id: 'stats', label: 'Thống kê', icon: BarChart3 },
            { id: 'invoices', label: 'Hóa đơn', icon: ReceiptText },
            { id: 'debt', label: 'Quản lý nợ', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-xs font-semibold transition active:scale-95 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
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
