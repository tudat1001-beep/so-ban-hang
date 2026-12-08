import { AppDatabase } from '../types/models';

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEFAULT_STORE_SETTINGS = {
  id: '1',
  name: 'CỬA HÀNG ĐIỆN THOẠI MINH ANH',
  address: '128 Nguyễn Trãi, Thanh Xuân, Hà Nội',
  phone: '0912 345 678',
  bankName: 'Vietcombank',
  bankAccount: '1029384756',
  accountHolder: 'NGUYEN VAN MINH',
};

export function createSampleDatabase(): AppDatabase {
  const d0 = daysAgo(0);
  const d1 = daysAgo(2);
  const d2 = daysAgo(8);
  const d3 = daysAgo(35);

  const now = new Date().toISOString();

  return {
    settings: { ...DEFAULT_STORE_SETTINGS },
    products: [
      {
        id: 'sp_1',
        name: 'iPhone 14 Pro Max 128GB',
        costPrice: 16200000,
        sellPrice: 17500000,
        unit: 'Máy',
        note: 'Bản VN/A',
        updatedAt: now,
      },
      {
        id: 'sp_2',
        name: 'Samsung S24 Ultra 256GB',
        costPrice: 19400000,
        sellPrice: 21000000,
        unit: 'Máy',
        note: '',
        updatedAt: now,
      },
      {
        id: 'sp_3',
        name: 'Sạc nhanh Anker 45W',
        costPrice: 320000,
        sellPrice: 450000,
        unit: 'Cái',
        note: 'Phụ kiện',
        updatedAt: now,
      },
      {
        id: 'sp_4',
        name: 'Tai nghe AirPods Pro 2',
        costPrice: 4300000,
        sellPrice: 4800000,
        unit: 'Bộ',
        note: '',
        updatedAt: now,
      },
      {
        id: 'sp_5',
        name: 'iPhone 15 Pro 256GB',
        costPrice: 21300000,
        sellPrice: 22800000,
        unit: 'Máy',
        note: '',
        updatedAt: now,
      },
    ],
    customers: [
      {
        id: 'kh_1',
        name: 'Anh Tuấn - Cầu Giấy',
        note: 'Khách sỉ, hay lấy iPhone & phụ kiện',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kh_2',
        name: 'Chị Hương - Hà Đông',
        note: 'Thanh toán chuyển khoản cuối tuần',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kh_3',
        name: 'Cửa hàng Thành Đạt',
        note: 'Lấy máy lướt số lượng',
        updatedAt: new Date().toISOString(),
      },
    ],
    invoices: [
      {
        id: 'hd_001',
        date: d3,
        customerId: 'kh_1',
        previousDebt: 0,
        previousDebtDate: '',
        note: 'Đơn đầu tháng trước',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'hd_002',
        date: d2,
        customerId: 'kh_2',
        previousDebt: 0,
        previousDebtDate: '',
        note: 'Giao tận nơi',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'hd_003',
        date: d1,
        customerId: 'kh_1',
        previousDebt: 2500000,
        previousDebtDate: d3.split('-').reverse().join('/'),
        note: 'Kèm cường lực + ốp',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'hd_004',
        date: d0,
        customerId: 'kh_3',
        previousDebt: 0,
        previousDebtDate: '',
        note: 'Đơn hôm nay',
        updatedAt: new Date().toISOString(),
      },
    ],
    items: [
      {
        id: 'it_1',
        invoiceId: 'hd_001',
        productName: 'iPhone 14 Pro Max 128GB',
        quantity: 1,
        sellPrice: 17500000,
        costPrice: 16200000,
        date: d3,
      },
      {
        id: 'it_2',
        invoiceId: 'hd_002',
        productName: 'Samsung S24 Ultra 256GB',
        quantity: 1,
        sellPrice: 21000000,
        costPrice: 19400000,
        date: d2,
      },
      {
        id: 'it_3',
        invoiceId: 'hd_002',
        productName: 'Sạc nhanh Anker 45W',
        quantity: 2,
        sellPrice: 450000,
        costPrice: 320000,
        date: d2,
      },
      {
        id: 'it_4',
        invoiceId: 'hd_003',
        productName: 'iPhone 14 Pro Max 128GB',
        quantity: 1,
        sellPrice: 17500000,
        costPrice: 16200000,
        date: d1,
      },
      {
        id: 'it_5',
        invoiceId: 'hd_003',
        productName: 'Tai nghe AirPods Pro 2',
        quantity: 2,
        sellPrice: 4800000,
        costPrice: 4300000,
        date: d1,
      },
      {
        id: 'it_6',
        invoiceId: 'hd_004',
        productName: 'iPhone 15 Pro 256GB',
        quantity: 2,
        sellPrice: 22800000,
        costPrice: 21300000,
        date: d0,
      },
    ],
    payments: [
      {
        id: 'pm_1',
        invoiceId: 'hd_001',
        date: d3,
        amount: 15000000,
        note: 'Chuyển khoản VCB',
      },
      {
        id: 'pm_2',
        invoiceId: 'hd_002',
        date: d2,
        amount: 21900000,
        note: 'Thanh toán đủ',
      },
      {
        id: 'pm_3',
        invoiceId: 'hd_003',
        date: d1,
        amount: 20000000,
        note: 'Cọc trước 20tr',
      },
      {
        id: 'pm_4',
        invoiceId: 'hd_004',
        date: d0,
        amount: 30000000,
        note: 'Chuyển khoản đợt 1',
      },
    ],
  };
}
