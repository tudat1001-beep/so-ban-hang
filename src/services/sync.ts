import { createClient } from '@supabase/supabase-js';
import { AppDatabase, SyncConfig } from '../types/models';
import { DEFAULT_STORE_SETTINGS } from '../data/sampleData';

export const SUPABASE_SCHEMA_SQL = `-- Chạy đoạn SQL này trong Supabase SQL Editor (1 lần duy nhất)
create table if not exists customers (
  id text primary key,
  name text not null,
  note text default '',
  updated_at timestamptz default now()
);

create table if not exists products (
  id text primary key,
  name text not null,
  cost_price numeric not null default 0,
  sell_price numeric not null default 0,
  unit text default 'Cái',
  note text default '',
  updated_at timestamptz default now()
);

create table if not exists invoices (
  id text primary key,
  date text not null,
  customer_id text not null,
  previous_debt numeric default 0,
  previous_debt_date text default '',
  note text default '',
  updated_at timestamptz default now()
);

create table if not exists invoice_items (
  id text primary key,
  invoice_id text not null,
  product_name text not null,
  quantity numeric not null default 1,
  sell_price numeric not null default 0,
  cost_price numeric not null default 0,
  date text default ''
);

create table if not exists payments (
  id text primary key,
  invoice_id text not null,
  date text not null,
  amount numeric not null default 0,
  note text default ''
);

create table if not exists store_settings (
  id text primary key,
  name text not null,
  address text default '',
  phone text default '',
  bank_name text default '',
  bank_account text default '',
  account_holder text default ''
);

alter table customers enable row level security;
alter table products enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;
alter table payments enable row level security;
alter table store_settings enable row level security;

create policy "Allow all customers" on customers for all using (true) with check (true);
create policy "Allow all products" on products for all using (true) with check (true);
create policy "Allow all invoices" on invoices for all using (true) with check (true);
create policy "Allow all items" on invoice_items for all using (true) with check (true);
create policy "Allow all payments" on payments for all using (true) with check (true);
create policy "Allow all settings" on store_settings for all using (true) with check (true);`;

export const GOOGLE_APPS_SCRIPT_CODE = `// Dán code này vào Google Sheets > Tiện ích mở rộng > Apps Script
// Sau đó Triển khai (Deploy) > New deployment > Web app (Anyone has access)
function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const readSheet = (name) => {
    const sh = ss.getSheetByName(name);
    if (!sh) return [];
    const rows = sh.getDataRange().getValues();
    if (rows.length < 2) return [];
    const headers = rows[0].map(String);
    return rows.slice(1).filter(r => r.some(c => c !== '')).map(r => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = r[i]);
      return obj;
    });
  };
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    customers: readSheet('Khách hàng'),
    products: readSheet('Sản phẩm'),
    invoices: readSheet('Hóa đơn'),
    items: readSheet('Tổng hợp'),
    payments: readSheet('Tổng hợp trả hàng'),
    settings: readSheet('Cài đặt'),
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const writeSheet = (name, headers, rows) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.clearContents();
    sh.appendRow(headers);
    if (rows.length > 0) {
      sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
    }
  };
  writeSheet('Khách hàng', ['ID','Tên khách hàng','Ghi chú','update'],
    (payload.customers || []).map(c => [c.id, c.name, c.note, c.updatedAt]));
  writeSheet('Sản phẩm', ['ID','Tên sản phẩm','Giá vốn','Giá bán','Đơn vị','Ghi chú','update'],
    (payload.products || []).map(p => [p.id, p.name, p.costPrice, p.sellPrice, p.unit, p.note, p.updatedAt]));
  writeSheet('Hóa đơn', ['Mã hóa đơn','Ngáy bán','Tên khách hàng','Nợ cũ','Ghi chú nợ cũ','Ghi chú','Update'],
    (payload.invoices || []).map(i => [i.id, i.date, i.customerId, i.previousDebt, i.previousDebtDate, i.note, i.updatedAt]));
  writeSheet('Tổng hợp', ['ID','Mã hóa đơn','Tên hàng','Số lượng','Giá bán','Giá gốc','Ngày'],
    (payload.items || []).map(it => [it.id, it.invoiceId, it.productName, it.quantity, it.sellPrice, it.costPrice, it.date]));
  writeSheet('Tổng hợp trả hàng', ['ID','Mã hóa đơn','Ngày trả','Số tiền','Ghi chú'],
    (payload.payments || []).map(p => [p.id, p.invoiceId, p.date, p.amount, p.note]));
  const s = payload.settings || {};
  writeSheet('Cài đặt', ['ID','Tên','Địa chỉ','SĐT','Ngân hàng','STK','Tên tài khoản'],
    [[s.id || '1', s.name || '', s.address || '', s.phone || '', s.bankName || '', s.bankAccount || '', s.accountHolder || '']]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export async function pushToSupabase(config: SyncConfig, db: AppDatabase): Promise<void> {
  const supabase = createClient(config.supabaseUrl.trim(), config.supabaseAnonKey.trim());

  const upsert = async (table: string, rows: Record<string, unknown>[]) => {
    if (rows.length === 0) return;
    const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`Supabase (${table}): ${error.message}`);
  };

  await upsert(
    'customers',
    db.customers.map((c) => ({
      id: c.id,
      name: c.name,
      note: c.note,
      updated_at: c.updatedAt,
    }))
  );
  await upsert(
    'products',
    (db.products ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      cost_price: p.costPrice,
      sell_price: p.sellPrice,
      unit: p.unit,
      note: p.note,
      updated_at: p.updatedAt,
    }))
  );
  await upsert(
    'invoices',
    db.invoices.map((i) => ({
      id: i.id,
      date: i.date,
      customer_id: i.customerId,
      previous_debt: i.previousDebt,
      previous_debt_date: i.previousDebtDate,
      note: i.note,
      updated_at: i.updatedAt,
    }))
  );
  await upsert(
    'invoice_items',
    db.items.map((it) => ({
      id: it.id,
      invoice_id: it.invoiceId,
      product_name: it.productName,
      quantity: it.quantity,
      sell_price: it.sellPrice,
      cost_price: it.costPrice,
      date: it.date,
    }))
  );
  await upsert(
    'payments',
    db.payments.map((p) => ({
      id: p.id,
      invoice_id: p.invoiceId,
      date: p.date,
      amount: p.amount,
      note: p.note,
    }))
  );
  await upsert('store_settings', [
    {
      id: db.settings.id || '1',
      name: db.settings.name,
      address: db.settings.address,
      phone: db.settings.phone,
      bank_name: db.settings.bankName,
      bank_account: db.settings.bankAccount,
      account_holder: db.settings.accountHolder,
    },
  ]);
}

export async function pullFromSupabase(config: SyncConfig): Promise<AppDatabase> {
  const supabase = createClient(config.supabaseUrl.trim(), config.supabaseAnonKey.trim());

  const [cRes, prRes, iRes, itRes, pRes, sRes] = await Promise.all([
    supabase.from('customers').select('*'),
    supabase.from('products').select('*'),
    supabase.from('invoices').select('*'),
    supabase.from('invoice_items').select('*'),
    supabase.from('payments').select('*'),
    supabase.from('store_settings').select('*').limit(1),
  ]);

  for (const r of [cRes, prRes, iRes, itRes, pRes, sRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const s = sRes.data?.[0];
  return {
    customers: (cRes.data ?? []).map((c) => ({
      id: String(c.id),
      name: String(c.name ?? ''),
      note: String(c.note ?? ''),
      updatedAt: String(c.updated_at ?? new Date().toISOString()),
    })),
    products: (prRes.data ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name ?? ''),
      costPrice: Number(p.cost_price ?? 0),
      sellPrice: Number(p.sell_price ?? 0),
      unit: String(p.unit ?? 'Cái'),
      note: String(p.note ?? ''),
      updatedAt: String(p.updated_at ?? new Date().toISOString()),
    })),
    invoices: (iRes.data ?? []).map((i) => ({
      id: String(i.id),
      date: String(i.date ?? ''),
      customerId: String(i.customer_id ?? ''),
      previousDebt: Number(i.previous_debt ?? 0),
      previousDebtDate: String(i.previous_debt_date ?? ''),
      note: String(i.note ?? ''),
      updatedAt: String(i.updated_at ?? new Date().toISOString()),
    })),
    items: (itRes.data ?? []).map((it) => ({
      id: String(it.id),
      invoiceId: String(it.invoice_id ?? ''),
      productName: String(it.product_name ?? ''),
      quantity: Number(it.quantity ?? 1),
      sellPrice: Number(it.sell_price ?? 0),
      costPrice: Number(it.cost_price ?? 0),
      date: String(it.date ?? ''),
    })),
    payments: (pRes.data ?? []).map((p) => ({
      id: String(p.id),
      invoiceId: String(p.invoice_id ?? ''),
      date: String(p.date ?? ''),
      amount: Number(p.amount ?? 0),
      note: String(p.note ?? ''),
    })),
    settings: s
      ? {
          id: String(s.id ?? '1'),
          name: String(s.name ?? DEFAULT_STORE_SETTINGS.name),
          address: String(s.address ?? ''),
          phone: String(s.phone ?? ''),
          bankName: String(s.bank_name ?? ''),
          bankAccount: String(s.bank_account ?? ''),
          accountHolder: String(s.account_holder ?? ''),
        }
      : { ...DEFAULT_STORE_SETTINGS },
  };
}

export async function pushToGoogleSheets(config: SyncConfig, db: AppDatabase): Promise<void> {
  const url = config.gsheetsWebAppUrl.trim();
  if (!url) throw new Error('Chưa nhập Google Apps Script Web App URL');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(db),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Đồng bộ Google Sheets thất bại');
}

export async function pullFromGoogleSheets(config: SyncConfig): Promise<AppDatabase> {
  const url = config.gsheetsWebAppUrl.trim();
  if (!url) throw new Error('Chưa nhập Google Apps Script Web App URL');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Tải dữ liệu Google Sheets thất bại');

  const firstSetting = (data.settings ?? [])[0];
  return {
    customers: (data.customers ?? []).map((c: Record<string, unknown>) => ({
      id: String(c['ID'] ?? ''),
      name: String(c['Tên khách hàng'] ?? ''),
      note: String(c['Ghi chú'] ?? ''),
      updatedAt: String(c['update'] ?? new Date().toISOString()),
    })),
    products: (data.products ?? []).map((p: Record<string, unknown>) => ({
      id: String(p['ID'] ?? ''),
      name: String(p['Tên sản phẩm'] ?? ''),
      costPrice: Number(p['Giá vốn'] ?? 0),
      sellPrice: Number(p['Giá bán'] ?? 0),
      unit: String(p['Đơn vị'] ?? 'Cái'),
      note: String(p['Ghi chú'] ?? ''),
      updatedAt: String(p['update'] ?? new Date().toISOString()),
    })),
    invoices: (data.invoices ?? []).map((i: Record<string, unknown>) => ({
      id: String(i['Mã hóa đơn'] ?? ''),
      date: String(i['Ngáy bán'] ?? '').slice(0, 10),
      customerId: String(i['Tên khách hàng'] ?? ''),
      previousDebt: Number(i['Nợ cũ'] ?? 0),
      previousDebtDate: String(i['Ghi chú nợ cũ'] ?? ''),
      note: String(i['Ghi chú'] ?? ''),
      updatedAt: String(i['Update'] ?? new Date().toISOString()),
    })),
    items: (data.items ?? []).map((it: Record<string, unknown>) => ({
      id: String(it['ID'] ?? ''),
      invoiceId: String(it['Mã hóa đơn'] ?? ''),
      productName: String(it['Tên hàng'] ?? ''),
      quantity: Number(it['Số lượng'] ?? 1),
      sellPrice: Number(it['Giá bán'] ?? 0),
      costPrice: Number(it['Giá gốc'] ?? 0),
      date: String(it['Ngày'] ?? '').slice(0, 10),
    })),
    payments: (data.payments ?? []).map((p: Record<string, unknown>) => ({
      id: String(p['ID'] ?? ''),
      invoiceId: String(p['Mã hóa đơn'] ?? ''),
      date: String(p['Ngày trả'] ?? '').slice(0, 10),
      amount: Number(p['Số tiền'] ?? 0),
      note: String(p['Ghi chú'] ?? ''),
    })),
    settings: firstSetting
      ? {
          id: String(firstSetting['ID'] ?? '1'),
          name: String(firstSetting['Tên'] ?? DEFAULT_STORE_SETTINGS.name),
          address: String(firstSetting['Địa chỉ'] ?? ''),
          phone: String(firstSetting['SĐT'] ?? ''),
          bankName: String(firstSetting['Ngân hàng'] ?? ''),
          bankAccount: String(firstSetting['STK'] ?? ''),
          accountHolder: String(firstSetting['Tên tài khoản'] ?? ''),
        }
      : { ...DEFAULT_STORE_SETTINGS },
  };
}
