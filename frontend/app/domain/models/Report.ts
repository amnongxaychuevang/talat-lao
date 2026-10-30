import type { OrderStatus } from './Order';
import type { ExpenseCategory } from './Expense';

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
  pending: { stockImports: number; stockAdjustments: number; expenses: number; slipsToCheck: number };
  generatedAt: string;
  today?: SalesSummary;
  month?: SalesSummary;
  topProducts?: TopProduct[];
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
  category: string | null;
  stockQty: number;
  costPrice: number;
  standardPrice: number;
  stockValue: number;
}

export interface StockReport {
  stockValue: number;
  stockPieces: number;
  skuCount: number;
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
