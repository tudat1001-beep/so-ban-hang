export interface Customer {
  id: string;
  name: string;
  note: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  costPrice: number;
  sellPrice: number;
  unit: string;
  note: string;
  updatedAt: string;
}

export interface ProductProfitSummary {
  product: Product;
  soldQty: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
}

export interface Invoice {
  id: string;
  date: string; // YYYY-MM-DD
  customerId: string;
  previousDebt: number;
  previousDebtDate: string; // dd/mm/yyyy or ''
  note: string;
  updatedAt: string;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  productName: string;
  quantity: number;
  sellPrice: number;
  costPrice: number;
  date: string; // YYYY-MM-DD
}

export interface Payment {
  id: string;
  invoiceId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note: string;
}

export interface StoreSettings {
  id: string;
  name: string;
  address: string;
  phone: string;
  bankName: string;
  bankAccount: string;
  accountHolder: string;
}

export type SyncMode = 'local' | 'supabase' | 'gsheets';

export interface SyncConfig {
  mode: SyncMode;
  supabaseUrl: string;
  supabaseAnonKey: string;
  gsheetsWebAppUrl: string;
  lastSyncAt?: string;
}

export interface AppDatabase {
  customers: Customer[];
  products: Product[];
  invoices: Invoice[];
  items: InvoiceItem[];
  payments: Payment[];
  settings: StoreSettings;
}

export interface InvoiceComputed extends Invoice {
  customerName: string;
  items: InvoiceItem[];
  payments: Payment[];
  totalAmount: number; // Thành tiền
  totalCost: number; // Tổng vốn
  profit: number; // Lãi
  paidAmount: number; // Thanh toán
  remaining: number; // Còn lại = Thành tiền + Nợ cũ - Thanh toán
}

export interface CustomerDebtSummary {
  customer: Customer;
  totalSales: number;
  totalPaid: number;
  debt: number; // SUM(Thành tiền) - SUM(Thanh toán)
  invoiceCount: number;
  lastInvoiceDate?: string;
}
