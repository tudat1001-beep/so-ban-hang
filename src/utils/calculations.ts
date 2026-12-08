import {
  AppDatabase,
  CustomerDebtSummary,
  InvoiceComputed,
  InvoiceItem,
  Product,
  ProductProfitSummary,
} from '../types/models';
import { formatDateVN, formatMonthYearVN } from './format';

export function computeInvoices(db: AppDatabase): InvoiceComputed[] {
  const customerMap = new Map(db.customers.map((c) => [c.id, c.name]));

  const itemsByInvoice = new Map<string, InvoiceItem[]>();
  for (const item of db.items) {
    const list = itemsByInvoice.get(item.invoiceId) ?? [];
    list.push(item);
    itemsByInvoice.set(item.invoiceId, list);
  }

  const paymentsByInvoice = new Map<string, typeof db.payments>();
  for (const pm of db.payments) {
    const list = paymentsByInvoice.get(pm.invoiceId) ?? [];
    list.push(pm);
    paymentsByInvoice.set(pm.invoiceId, list);
  }

  return db.invoices
    .map((inv) => {
      const items = itemsByInvoice.get(inv.id) ?? [];
      const payments = paymentsByInvoice.get(inv.id) ?? [];
      const totalAmount = items.reduce((sum, it) => sum + it.sellPrice * it.quantity, 0);
      const totalCost = items.reduce((sum, it) => sum + it.costPrice * it.quantity, 0);
      const profit = totalAmount - totalCost;
      const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
      const remaining = totalAmount + (inv.previousDebt || 0) - paidAmount;

      return {
        ...inv,
        customerName: customerMap.get(inv.customerId) ?? 'Khách lẻ',
        items,
        payments,
        totalAmount,
        totalCost,
        profit,
        paidAmount,
        remaining,
      };
    })
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

/**
 * Giống công thức AppSheet:
 * Lookup(MAXROW("Hóa Đơn","_RowNumber",([Tên khách hàng]=[_THISROW].[Tên khách hàng])),"Hóa đơn","Mã hóa đơn","Còn lại")
 */
export function getLatestCustomerDebt(
  computedInvoices: InvoiceComputed[],
  customerId: string,
  excludeInvoiceId?: string
): { previousDebt: number; previousDebtDate: string } {
  if (!customerId) {
    return { previousDebt: 0, previousDebtDate: '' };
  }
  const customerInvoices = computedInvoices.filter(
    (inv) => inv.customerId === customerId && inv.id !== excludeInvoiceId
  );
  if (customerInvoices.length === 0) {
    return { previousDebt: 0, previousDebtDate: '' };
  }
  const latest = customerInvoices[0];
  return {
    previousDebt: Math.max(0, latest.remaining),
    previousDebtDate: formatDateVN(latest.date),
  };
}

/**
 * Giống công thức AppSheet ở bảng Tổng hợp:
 * Tự gợi ý Giá bán & Giá gốc gần nhất của đúng khách hàng + tên hàng đó;
 * nếu khách hàng đó chưa từng mua thì fallback về giá gần nhất của mặt hàng đó.
 */
export function getSuggestedPrices(
  db: AppDatabase,
  productName: string,
  customerId: string
): { sellPrice: number; costPrice: number; source: string } | null {
  const normalized = productName.trim().toLowerCase();
  if (!normalized) return null;

  const invoiceCustomerMap = new Map(db.invoices.map((i) => [i.id, i.customerId]));
  const matchingItems = [...db.items]
    .reverse()
    .filter((it) => it.productName.trim().toLowerCase() === normalized);

  const sameCustomer = matchingItems.find(
    (it) => invoiceCustomerMap.get(it.invoiceId) === customerId
  );
  if (sameCustomer) {
    return {
      sellPrice: sameCustomer.sellPrice,
      costPrice: sameCustomer.costPrice,
      source: 'Giá gần nhất của khách này',
    };
  }

  const catalogProduct = (db.products ?? []).find(
    (p) => p.name.trim().toLowerCase() === normalized
  );
  if (catalogProduct) {
    return {
      sellPrice: catalogProduct.sellPrice,
      costPrice: catalogProduct.costPrice,
      source: 'Giá niêm yết trong Danh mục SP',
    };
  }

  if (matchingItems.length > 0) {
    return {
      sellPrice: matchingItems[0].sellPrice,
      costPrice: matchingItems[0].costPrice,
      source: 'Giá gần nhất của mặt hàng',
    };
  }

  return null;
}

export function getAllProductSuggestions(db: AppDatabase): string[] {
  const seen = new Set<string>();
  const list: string[] = [];

  for (const p of db.products ?? []) {
    const name = p.name.trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      list.push(name);
    }
  }

  for (let i = db.items.length - 1; i >= 0; i--) {
    const name = db.items[i].productName.trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      list.push(name);
    }
  }
  return list;
}

export function computeProductProfits(db: AppDatabase): {
  summaries: ProductProfitSummary[];
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
} {
  const map = new Map<string, ProductProfitSummary>();

  for (const p of db.products ?? []) {
    const key = p.name.trim().toLowerCase();
    map.set(key, {
      product: p,
      soldQty: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      marginPercent: 0,
    });
  }

  for (const it of db.items) {
    const cleanName = it.productName.trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      const virtualProduct: Product = {
        id: `auto_${key}`,
        name: cleanName,
        costPrice: it.costPrice,
        sellPrice: it.sellPrice,
        unit: 'Cái',
        note: 'Từ hóa đơn',
        updatedAt: it.date,
      };
      entry = {
        product: virtualProduct,
        soldQty: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        marginPercent: 0,
      };
      map.set(key, entry);
    }
    entry.soldQty += it.quantity;
    entry.revenue += it.sellPrice * it.quantity;
    entry.cost += it.costPrice * it.quantity;
    entry.profit = entry.revenue - entry.cost;
    entry.marginPercent = entry.revenue > 0 ? (entry.profit / entry.revenue) * 100 : 0;
  }

  const summaries = Array.from(map.values()).sort((a, b) => b.profit - a.profit);
  const totalRevenue = summaries.reduce((s, x) => s + x.revenue, 0);
  const totalCost = summaries.reduce((s, x) => s + x.cost, 0);
  const totalProfit = totalRevenue - totalCost;

  return { summaries, totalRevenue, totalCost, totalProfit };
}

/**
 * Giống công thức Dư nợ của bảng Khách hàng trong AppSheet:
 * SUM([Related Hóa đơns][Thành tiền]) - SUM([Related Hóa đơns][Thanh toán])
 */
export function computeCustomerDebts(
  db: AppDatabase,
  computedInvoices: InvoiceComputed[]
): { summaries: CustomerDebtSummary[]; totalAllDebt: number } {
  const byCustomer = new Map<string, InvoiceComputed[]>();
  for (const inv of computedInvoices) {
    const list = byCustomer.get(inv.customerId) ?? [];
    list.push(inv);
    byCustomer.set(inv.customerId, list);
  }

  const summaries: CustomerDebtSummary[] = db.customers.map((customer) => {
    const invs = byCustomer.get(customer.id) ?? [];
    const totalSales = invs.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = invs.reduce((s, i) => s + i.paidAmount, 0);
    const debt = totalSales - totalPaid;
    return {
      customer,
      totalSales,
      totalPaid,
      debt,
      invoiceCount: invs.length,
      lastInvoiceDate: invs[0]?.date,
    };
  });

  summaries.sort((a, b) => b.debt - a.debt);
  const totalAllDebt = summaries.reduce((s, x) => s + x.debt, 0);

  return { summaries, totalAllDebt };
}

export interface MonthlyStat {
  monthKey: string; // e.g. "12/2026"
  sortKey: string; // e.g. "2026-12"
  revenue: number;
  cost: number;
  profit: number;
  invoiceCount: number;
}

export function computeStatsByDateRange(
  computedInvoices: InvoiceComputed[],
  fromDate: string,
  toDate: string
) {
  const filtered = computedInvoices.filter((inv) => {
    if (fromDate && inv.date < fromDate) return false;
    if (toDate && inv.date > toDate) return false;
    return true;
  });

  const totalRevenue = filtered.reduce((s, i) => s + i.totalAmount, 0);
  const totalCost = filtered.reduce((s, i) => s + i.totalCost, 0);
  const totalProfit = filtered.reduce((s, i) => s + i.profit, 0);
  const totalPaid = filtered.reduce((s, i) => s + i.paidAmount, 0);

  const monthMap = new Map<string, MonthlyStat>();
  for (const inv of filtered) {
    const sortKey = inv.date.slice(0, 7);
    const monthKey = formatMonthYearVN(inv.date);
    const existing = monthMap.get(sortKey) ?? {
      monthKey,
      sortKey,
      revenue: 0,
      cost: 0,
      profit: 0,
      invoiceCount: 0,
    };
    existing.revenue += inv.totalAmount;
    existing.cost += inv.totalCost;
    existing.profit += inv.profit;
    existing.invoiceCount += 1;
    monthMap.set(sortKey, existing);
  }

  const monthlyStats = Array.from(monthMap.values()).sort((a, b) =>
    b.sortKey.localeCompare(a.sortKey)
  );

  return {
    filtered,
    totalRevenue,
    totalCost,
    totalProfit,
    totalPaid,
    monthlyStats,
  };
}
