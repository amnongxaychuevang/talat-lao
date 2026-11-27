// Expiry dates: an option per product (food, cosmetics, medicine…). Shops that never turn it on
// get `tracking: false`, and the menu entry and dashboard card stay hidden.

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'unknown';

/** One lot still on the shelf (worked out by the server: earliest expiry is sold first). */
export interface ExpiryRow {
  productId: number;
  sku: string;
  name: string;
  nameEn?: string | null;
  brand: string | null;
  color: string | null;
  colorEn?: string | null;
  size: string | null;
  isActive: boolean;
  lotNo: string | null;
  /** YYYY-MM-DD; null = pieces with no known date. */
  expiryDate: string | null;
  daysLeft: number | null;
  qty: number;
  state: ExpiryState;
}

export interface ExpirySummary {
  expired: number;
  soon: number;
  /** "Soon" means within this many days. */
  warnDays: number;
}

export interface ExpiryPage {
  tracking: boolean;
  rows: ExpiryRow[];
  total: number;
  page: number;
  limit: number;
  /** null = all lots, undated ones too. */
  days: number | null;
  summary: ExpirySummary;
}

/** The look-ahead choices on the expiry page. */
export const EXPIRY_WINDOWS = [30, 60, 90, 180] as const;
