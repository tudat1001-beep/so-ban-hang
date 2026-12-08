import React, { useState } from 'react';
import {
  X,
  Store,
  Cloud,
  Upload,
  Download,
  Copy,
  Check,
  Trash2,
  RotateCcw,
  FileJson,
  BookOpen,
} from 'lucide-react';
import { AppDatabase, StoreSettings, SyncConfig, SyncMode } from '../types/models';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  SUPABASE_SCHEMA_SQL,
  pullFromGoogleSheets,
  pullFromSupabase,
  pushToGoogleSheets,
  pushToSupabase,
} from '../services/sync';
import { formatDateTimeVN } from '../utils/format';

interface SettingsModalProps {
  db: AppDatabase;
  syncConfig: SyncConfig;
  onClose: () => void;
  onUpdateSettings: (settings: StoreSettings) => void;
  onUpdateSyncConfig: (config: SyncConfig) => void;
  onReplaceDatabase: (newDb: AppDatabase) => void;
  onClearAllData: () => void;
  onResetSampleData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  db,
  syncConfig,
  onClose,
  onUpdateSettings,
  onUpdateSyncConfig,
  onReplaceDatabase,
  onClearAllData,
  onResetSampleData,
}) => {
  const [section, setSection] = useState<'store' | 'sync' | 'backup'>('store');
  const [settings, setSettings] = useState<StoreSettings>(db.settings);
  const [config, setConfig] = useState<SyncConfig>(syncConfig);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settings);
    alert('Đã lưu thông tin cửa hàng!');
  };

  const handlePush = async () => {
    try {
      setSyncBusy(true);
      setSyncMsg('');
      onUpdateSyncConfig(config);
      if (config.mode === 'supabase') {
        await pushToSupabase(config, db);
      } else if (config.mode === 'gsheets') {
        await pushToGoogleSheets(config, db);
      } else {
        throw new Error('Hãy chọn Supabase hoặc Google Sheets trước');
      }
      const updated = { ...config, lastSyncAt: new Date().toISOString() };
      setConfig(updated);
      onUpdateSyncConfig(updated);
      setSyncMsg('Đã đẩy dữ liệu lên Cloud thành công!');
    } catch (err) {
      setSyncMsg('Lỗi: ' + (err instanceof Error ? err.message : 'Không xác định'));
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePull = async () => {
    try {
      setSyncBusy(true);
      setSyncMsg('');
      onUpdateSyncConfig(config);
      const remoteDb =
        config.mode === 'supabase'
          ? await pullFromSupabase(config)
          : config.mode === 'gsheets'
          ? await pullFromGoogleSheets(config)
          : null;
      if (!remoteDb) throw new Error('Hãy chọn Supabase hoặc Google Sheets trước');
      onReplaceDatabase(remoteDb);
      setSettings(remoteDb.settings);
      const updated = { ...config, lastSyncAt: new Date().toISOString() };
      setConfig(updated);
      onUpdateSyncConfig(updated);
      setSyncMsg('Đã tải dữ liệu từ Cloud về máy!');
    } catch (err) {
      setSyncMsg('Lỗi: ' + (err instanceof Error ? err.message : 'Không xác định'));
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCopySnippet = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SoBanHang_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (!Array.isArray(parsed.invoices) || !Array.isArray(parsed.customers)) {
          throw new Error('File không đúng định dạng Sổ Bán Hàng');
        }
        onReplaceDatabase(parsed);
        setSettings(parsed.settings);
        alert('Khôi phục dữ liệu thành công!');
      } catch (err) {
        alert('Lỗi đọc file: ' + (err instanceof Error ? err.message : 'Không hợp lệ'));
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <h2 className="text-base font-bold text-slate-900">Cài đặt & Đồng bộ</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1.5 border-b border-slate-200 bg-white px-4 py-2">
        {[
          { id: 'store', label: 'Cửa hàng', icon: Store },
          { id: 'sync', label: 'Cloud Sync', icon: Cloud },
          { id: 'backup', label: 'Dữ liệu', icon: FileJson },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id as 'store' | 'sync' | 'backup')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ${
                section === t.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-20">
        {section === 'store' && (
          <form
            onSubmit={handleSaveStore}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <p className="text-xs text-slate-500">
              Thông tin này hiển thị trên đầu phiếu hóa đơn gửi khách.
            </p>
            {[
              { key: 'name', label: 'Tên cửa hàng' },
              { key: 'address', label: 'Địa chỉ' },
              { key: 'phone', label: 'Số điện thoại' },
              { key: 'bankName', label: 'Ngân hàng' },
              { key: 'bankAccount', label: 'Số tài khoản (STK)' },
              { key: 'accountHolder', label: 'Tên chủ tài khoản' },
            ].map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  {f.label}
                </label>
                <input
                  type="text"
                  value={settings[f.key as keyof StoreSettings]}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, [f.key]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
            ))}
            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white"
            >
              Lưu thông tin cửa hàng
            </button>
          </form>
        )}

        {section === 'sync' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <label className="block text-xs font-bold text-slate-700">
                Chọn nguồn đồng bộ
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'local', label: 'Trình duyệt' },
                  { id: 'supabase', label: 'Supabase' },
                  { id: 'gsheets', label: 'Google Sheets' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      const next = { ...config, mode: m.id as SyncMode };
                      setConfig(next);
                      onUpdateSyncConfig(next);
                    }}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      config.mode === m.id
                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {config.mode === 'local' && (
                <p className="rounded-xl bg-teal-50 px-3 py-2 text-xs text-teal-800">
                  Ứng dụng đang lưu dữ liệu trực tiếp trên trình duyệt của máy này. Khách có thể nhập thử thoải mái mà không ảnh hưởng dữ liệu của người khác.
                </p>
              )}

              {config.mode === 'supabase' && (
                <div className="space-y-2.5 pt-2">
                  <input
                    type="url"
                    placeholder="Supabase Project URL (https://xxx.supabase.co)"
                    value={config.supabaseUrl}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, supabaseUrl: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
                  />
                  <input
                    type="password"
                    placeholder="Supabase Anon Public Key"
                    value={config.supabaseAnonKey}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, supabaseAnonKey: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopySnippet(SUPABASE_SCHEMA_SQL)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-700"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedCode
                        ? 'Đã copy SQL tạo bảng!'
                        : 'Copy SQL tạo 5 bảng trong Supabase'}
                    </span>
                  </button>
                </div>
              )}

              {config.mode === 'gsheets' && (
                <div className="space-y-2.5 pt-2">
                  <input
                    type="url"
                    placeholder="Google Apps Script Web App URL (https://script.google.com/.../exec)"
                    value={config.gsheetsWebAppUrl}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, gsheetsWebAppUrl: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopySnippet(GOOGLE_APPS_SCRIPT_CODE)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-700"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedCode
                        ? 'Đã copy mã Apps Script!'
                        : 'Copy mã Apps Script gắn vào Google Sheets cũ'}
                    </span>
                  </button>
                </div>
              )}

              {config.mode !== 'local' && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handlePush}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Đẩy lên Cloud</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handlePull}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-teal-700 bg-white py-2.5 text-xs font-semibold text-teal-800 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải về máy</span>
                  </button>
                </div>
              )}

              {syncMsg && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    syncMsg.startsWith('Lỗi')
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {syncMsg}
                </p>
              )}

              {config.lastSyncAt && (
                <p className="text-[11px] text-slate-400">
                  Lần đồng bộ gần nhất: {formatDateTimeVN(config.lastSyncAt)}
                </p>
              )}
            </div>
          </div>
        )}

        {section === 'backup' && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <a
              href="./huong-dan.html"
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 py-3 text-xs font-bold text-teal-800"
            >
              <BookOpen className="h-4 w-4" />
              <span>Xem hướng dẫn sử dụng (có hình ảnh)</span>
            </a>

            <button
              type="button"
              onClick={handleExportJson}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-xs font-semibold text-slate-800"
            >
              <Download className="h-4 w-4" />
              <span>Xuất file sao lưu (.JSON)</span>
            </button>

            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-3 text-xs font-semibold text-slate-700">
              <Upload className="h-4 w-4" />
              <span>Khôi phục từ file (.JSON)</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (confirm('Khôi phục lại dữ liệu mẫu ban đầu?')) {
                    onResetSampleData();
                    alert('Đã tạo lại dữ liệu mẫu!');
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-semibold text-amber-800"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Nạp lại dữ liệu mẫu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      'Xóa SẠCH toàn bộ hóa đơn, khách hàng và thanh toán để bắt đầu dùng thật? (Giữ lại thông tin cửa hàng)'
                    )
                  ) {
                    onClearAllData();
                    alert('Đã xóa sạch dữ liệu!');
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-700"
              >
                <Trash2 className="h-4 w-4" />
                <span>Xóa sạch dữ liệu để dùng thật</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
