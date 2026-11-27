import { EXPIRY_WARN_DAYS, daysLeft, expiryState, shelfLots, type ExpiryState } from '../../domain/expiry';

// The expiry page, the dashboard count and the Excel export: one row per lot still on the shelf.

export interface ExpiryRow {
  productId: number;
  sku: string;
  name: string;
  brand: string | null;
  color: string | null;
  colorEn: string | null;
  nameEn: string | null;
  size: string | null;
  isActive: boolean;
  lotNo: string | null;
  expiryDate: string | null;
  daysLeft: number | null;
  qty: number;
  state: ExpiryState;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Earliest expiry first; undated pieces last. `today` is a shop day (YYYY-MM-DD). */
export function expiryRows(products: any[], today: string): ExpiryRow[] {
  const rows = products.flatMap((p) => {
    const importLots = (p.importItems ?? []).map((i: any) => ({ lotNo: i.lotNo, expiryDate: ymd(i.expiryDate), qty: i.qty }));
    const lots = importLots.length > 0
      ? importLots
      : (p.expiryDate ? [{ lotNo: null, expiryDate: ymd(new Date(p.expiryDate)), qty: p.stockQty }] : []);
    return shelfLots(p.stockQty, lots).map((lot) => ({
      productId: p.productId,
      sku: p.sku,
      name: p.name,
      brand: p.brand ?? null,
      color: p.color,
      colorEn: p.colorEn ?? null,
      nameEn: p.nameEn ?? null,
      size: p.size,
      isActive: p.isActive,
      lotNo: lot.lotNo,
      expiryDate: lot.expiryDate,
      daysLeft: lot.expiryDate ? daysLeft(lot.expiryDate, today) : null,
      qty: lot.qty,
      state: expiryState(lot.expiryDate, today),
    }));
  });
  return rows.sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999') || a.name.localeCompare(b.name));
}

/** Lots expiring within `days` (expired ones included); null = everything, undated too. */
export const rowsWithin = (rows: ExpiryRow[], days: number | null) =>
  days === null ? rows : rows.filter((r) => r.daysLeft !== null && r.daysLeft <= days);

/** Lots to deal with: already expired, and expiring within EXPIRY_WARN_DAYS. */
export const expirySummary = (rows: ExpiryRow[]) => ({
  expired: rows.filter((r) => r.state === 'expired').length,
  soon: rows.filter((r) => r.state === 'soon').length,
  warnDays: EXPIRY_WARN_DAYS,
});
