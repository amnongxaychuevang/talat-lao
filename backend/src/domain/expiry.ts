import { fail } from './errors';

// Expiry dates, for the products that track them (an option per product: food, cosmetics, medicine…).
// Each receiving bill line carries an expiry date (and maybe a lot number). What is on the shelf is
// worked out, not counted per piece: the shop sells and writes off the earliest expiry first, so the
// stock left is made of the latest-expiring pieces received. Sales, cancels and bill edits need no lots.

/** "Expiring soon" on the dashboard and the expiry page's default filter. */
export const EXPIRY_WARN_DAYS = 60;

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'unknown';

export interface ReceivedLot {
  lotNo: string | null;
  /** YYYY-MM-DD */
  expiryDate: string;
  qty: number;
}

export interface ShelfLot {
  lotNo: string | null;
  /** YYYY-MM-DD; null for pieces with no known date (stock from before tracking was turned on, or added by hand). */
  expiryDate: string | null;
  qty: number;
}

/** The pieces on the shelf by lot, earliest expiry first. Pieces beyond what was received come last, undated. */
export function shelfLots(stockQty: number, received: ReceivedLot[]): ShelfLot[] {
  let left = Math.max(0, Math.floor(stockQty));
  // The same lot received twice is one lot on the shelf.
  const merged = new Map<string, ReceivedLot>();
  for (const lot of received) {
    const key = `${lot.expiryDate}|${lot.lotNo ?? ''}`;
    const seen = merged.get(key);
    merged.set(key, seen ? { ...seen, qty: seen.qty + lot.qty } : { ...lot });
  }
  const latestFirst = [...merged.values()].sort((a, b) => b.expiryDate.localeCompare(a.expiryDate) || (b.lotNo ?? '').localeCompare(a.lotNo ?? ''));
  const shelf: ShelfLot[] = [];
  for (const lot of latestFirst) {
    if (!left) break;
    const qty = Math.min(left, lot.qty);
    shelf.unshift({ lotNo: lot.lotNo, expiryDate: lot.expiryDate, qty });
    left -= qty;
  }
  if (left) shelf.push({ lotNo: null, expiryDate: null, qty: left });
  return shelf;
}

/** Whole days from today (a shop day, YYYY-MM-DD) to the expiry date; negative once past. */
export const daysLeft = (expiryDate: string, today: string) =>
  Math.round((Date.parse(`${expiryDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

/** The expiry date is the last good day. */
export function expiryState(expiryDate: string | null, today: string, warnDays = EXPIRY_WARN_DAYS): ExpiryState {
  if (!expiryDate) return 'unknown';
  const days = daysLeft(expiryDate, today);
  if (days < 0) return 'expired';
  return days <= warnDays ? 'soon' : 'ok';
}

/** Receiving bills: a product that tracks expiry needs a date on every line; the others never carry one. */
export function importLineExpiry(
  line: { productId: number; lotNo?: string | null; expiryDate?: string | null },
  tracksExpiry: boolean,
): { lotNo: string | null; expiryDate: Date | null } {
  if (!tracksExpiry) return { lotNo: null, expiryDate: null };
  if (!line.expiryDate) throw fail(`Product ${line.productId} needs an expiry date on each receiving line`);
  return { lotNo: line.lotNo?.trim() || null, expiryDate: new Date(`${line.expiryDate}T00:00:00Z`) };
}
