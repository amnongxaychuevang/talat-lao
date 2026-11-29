import type { OrderStatus } from './Order';
import type { ExpenseCategory } from './Expense';
import type { ExpirySummary } from './Expiry';

export interface SalesSummary {
  netSales: number;
  discount: number;
  shippingCollected: number;
  moneyReceived: number;
  costOfGoods: number;
  grossProfit: number;
  /** Percent of net sales. */
  grossMargin: number;
  expenses: number;
  /** Approved stock adjustments at cost: damaged/lost minus found. */
  stockWriteOff: number;
  netProfit: number;
  orderCount: number;
  averageOrderValue: number;
  buyingCustomers: number;
  totalCustomers: number;
  newCustomers: number;
  stockValue: number;
  stockPieces: number;
  skuCount: number;
  cashBalance: number;
}

export interface TopProduct {
  rank: number;
  productId: number;
  sku: string;
  name: string;
  nameEn?: string | null;
  color?: string | null;
  colorEn?: string | null;
  size?: string | null;
  qty: number;
  sales: number;
  cost: number;
  profit: number;
}

/** Employees get counts and stock alerts; admin also gets live sales. */
export interface Dashboard {
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  lowStock: { productId: number; sku: string; name: string; stockQty: number }[];
  /** How many products on sale are at or under lowStockAt pieces (the list above is the first few). */
  lowStockCount: number;
  lowStockAt: number;
  pending: {
    stockImports: number; stockAdjustments: number; expenses: number; slipsToCheck: number; codToCollect?: number; errorsOpen?: number; unreadChats?: number;
    /** Platform admin: shops waiting for approval, and shops' package payments waiting to be checked. */
    pendingShops?: number; planPayments?: number;
    /** Trust & safety: identity checks and product reports (platform), complaints waiting (shop: open, platform: escalated). */
    kycPending?: number; reportsOpen?: number; disputesWaiting?: number;
  };
  /** Lots expired or expiring soon; tracking is false when no product tracks expiry. */
  expiry: ExpirySummary & { tracking: boolean };
  generatedAt: string;
  today?: SalesSummary;
  month?: SalesSummary;
  topProducts?: TopProduct[];
  /** Admin, this month: goods sold per category (line prices), biggest first. */
  salesByCategory?: { categoryId: number | null; name: string | null; nameEn: string | null; sales: number; qty: number }[];
  /** Admin, this month: online checkout vs. bills keyed in at the shop. */
  salesByChannel?: { channel: 'online' | 'staff'; orders: number; netSales: number }[];
}

export interface DailyRow {
  day: string;
  orders: number;
  netSales: number;
  costOfGoods: number;
  grossProfit: number;
}

export interface StockRow {
  productId: number;
  sku: string;
  name: string;
  nameEn?: string | null;
  color?: string | null;
  colorEn?: string | null;
  size?: string | null;
  category: string | null;
  categoryEn?: string | null;
  stockQty: number;
  costPrice: number;
  standardPrice: number;
  stockValue: number;
}

export interface StockReport {
  stockValue: number;
  stockPieces: number;
  skuCount: number;
  total: number;
  page: number;
  limit: number;
  items: StockRow[];
}

export interface ExpenseReport {
  total: number;
  byCategory: { category: ExpenseCategory; count: number; total: number }[];
}

export type CashEntryType = 'order' | 'stock_import' | 'expense' | 'opening' | 'deposit' | 'withdraw';

export interface CashEntry {
  date: string;
  type: CashEntryType;
  refId: number;
  ref: string | null;
  label: string | null;
  category?: ExpenseCategory;
  /** Money in is positive, money out negative. */
  amount: number;
  balance: number;
}

export interface CashLedger {
  from: string;
  to: string;
  openingBalance: number;
  moneyIn: number;
  moneyOut: number;
  closingBalance: number;
  entries: CashEntry[];
}

export interface DateRange {
  from?: string;
  to?: string;
}
