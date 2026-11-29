// "Buy X get Y free" deals. Within one bill, the deal's products are mixed freely: for every X + Y
// pieces bought, Y pieces are free — always the cheapest pieces, so the shop never gives away more
// than the deal promises. A product belongs to at most one running deal, so deals never overlap.

import { fail } from './errors';

export interface DealRule {
  dealId: number;
  name: string;
  buyQty: number;
  freeQty: number;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  isActive: boolean;
  productIds: number[];
}

export interface DealLine {
  productId: number;
  unitPrice: number;
  qty: number;
  status?: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function dealRunning(d: Pick<DealRule, 'isActive' | 'startsAt' | 'endsAt'>, now: Date = new Date()) {
  if (!d.isActive) return false;
  if (d.startsAt && new Date(d.startsAt).getTime() > now.getTime()) return false;
  if (d.endsAt && new Date(d.endsAt).getTime() <= now.getTime()) return false;
  return true;
}

/** How many of `pieces` are free: Y per full X + Y, plus any of a last partial group beyond X. */
export function freePieces(pieces: number, buyQty: number, freeQty: number) {
  const group = buyQty + freeQty;
  const full = Math.floor(pieces / group);
  return full * freeQty + Math.max(0, (pieces % group) - buyQty);
}

/** Money off one deal on these lines (normal paid lines only), cheapest pieces free. */
export function dealDiscountFor(lines: DealLine[], deal: Pick<DealRule, 'buyQty' | 'freeQty' | 'productIds'>) {
  const inDeal = new Set(deal.productIds);
  const runs = lines
    .filter((l) => inDeal.has(l.productId) && (l.status ?? 'normal') === 'normal' && l.qty > 0)
    .map((l) => ({ price: Number(l.unitPrice), qty: l.qty }))
    .sort((a, b) => a.price - b.price);
  let free = freePieces(runs.reduce((t, r) => t + r.qty, 0), deal.buyQty, deal.freeQty);
  let discount = 0;
  for (const r of runs) {
    if (free <= 0) break;
    const take = Math.min(free, r.qty);
    discount += take * r.price;
    free -= take;
  }
  return round2(discount);
}

/** The best money off from the shop's running deals for one bill, with the deals that gave it. */
export function billDeals(lines: DealLine[], deals: DealRule[], now: Date = new Date()) {
  const applied = deals
    .filter((d) => dealRunning(d, now))
    .map((d) => ({ dealId: d.dealId, name: d.name, discount: dealDiscountFor(lines, d) }))
    .filter((d) => d.discount > 0);
  return { discount: round2(applied.reduce((t, d) => t + d.discount, 0)), applied };
}

/** A deal as the shop sets it up. */
export function assertValidDeal(d: { buyQty: number; freeQty: number; startsAt?: Date | string | null; endsAt?: Date | string | null; productIds: number[] }) {
  if (!Number.isInteger(d.buyQty) || d.buyQty < 1 || d.buyQty > 100) throw fail('"Buy" must be a whole number from 1 to 100');
  if (!Number.isInteger(d.freeQty) || d.freeQty < 1 || d.freeQty > 100) throw fail('"Free" must be a whole number from 1 to 100');
  if (!d.productIds.length) throw fail('Choose at least one product');
  if (d.startsAt && d.endsAt && new Date(d.endsAt).getTime() <= new Date(d.startsAt).getTime()) throw fail('The end must be after the start');
}
