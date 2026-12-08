import { AppDatabase, SyncConfig } from '../types/models';
import { createSampleDatabase, DEFAULT_STORE_SETTINGS } from '../data/sampleData';

const DB_KEY = 'so_ban_hang_db_v1';
const SYNC_KEY = 'so_ban_hang_sync_v1';

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const sample = createSampleDatabase();
      saveDatabase(sample);
      return sample;
    }
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    return {
      customers: parsed.customers ?? [],
      products: parsed.products ?? [],
      invoices: parsed.invoices ?? [],
      items: parsed.items ?? [],
      payments: parsed.payments ?? [],
      settings: parsed.settings ?? { ...DEFAULT_STORE_SETTINGS },
    };
  } catch {
    return createSampleDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Bỏ qua nếu trình duyệt ở chế độ ẩn danh hoặc đầy bộ nhớ
  }
}

export function clearAllDataKeepingSettings(current: AppDatabase): AppDatabase {
  const emptyDb: AppDatabase = {
    customers: [],
    products: [],
    invoices: [],
    items: [],
    payments: [],
    settings: current.settings,
  };
  saveDatabase(emptyDb);
  return emptyDb;
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) {
      return {
        mode: 'local',
        supabaseUrl: '',
        supabaseAnonKey: '',
        gsheetsWebAppUrl: '',
      };
    }
    return JSON.parse(raw) as SyncConfig;
  } catch {
    return {
      mode: 'local',
      supabaseUrl: '',
      supabaseAnonKey: '',
      gsheetsWebAppUrl: '',
    };
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(config));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}
