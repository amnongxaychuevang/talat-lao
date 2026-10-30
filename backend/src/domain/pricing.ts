import { fail } from './errors';

export interface PriceTier {
  minQty: number;
  price: number;
}

/**
 * Price per piece for one customer: the highest step whose minQty is reached.
 * No step reached (or no price list at all) = shop front price.
 * e.g. steps [1→90, 10→80, 100→70]: 5 pcs → 90, 12 pcs → 80, 150 pcs → 70.
 * A running promotion (see activePromoPrice) and a regular customer's percent off the shop price
 * each win only when cheaper: discounts never stack, the customer pays the lowest of them.
 */
export const unitPriceFor = (
  standardPrice: number, tiers: PriceTier[] | undefined, qty: number, promoPrice?: number | null, discountPercent?: number | null,
): number => {
  let price = Number(standardPrice);
  const sorted = [...(tiers || [])].sort((a, b) => a.minQty - b.minQty);
  for (const tier of sorted) {
    if (qty >= tier.minQty) price = Number(tier.price);
  }
  if (promoPrice != null) price = Math.min(price, Number(promoPrice));
  if (discountPercent) price = Math.min(price, memberPrice(standardPrice, discountPercent));
  return price;
};

/** Shop price less a regular customer's percent, to the kip-cent like every stored price. */
export const memberPrice = (standardPrice: number, discountPercent: number) =>
  Math.round(Number(standardPrice) * (100 - Number(discountPercent))) / 100;

export interface Promotion {
  promoPrice: number | string | { toString(): string } | null;
  promoStartsAt: Date | null;
  promoEndsAt: Date | null;
}

/** The promotion price while it runs (start ≤ now < end; no start = from now), otherwise null. */
export const activePromoPrice = (p: Promotion, now: Date = new Date()): number | null => {
  if (p.promoPrice == null || !p.promoEndsAt) return null;
  if (p.promoStartsAt && now < p.promoStartsAt) return null;
  if (now >= p.promoEndsAt) return null;
  return Number(p.promoPrice);
};

/** Checks a promotion before it is saved: cheaper than the shop price, with an end after its start. */
export const assertValidPromotion = (standardPrice: number, p: Promotion) => {
  if (p.promoPrice == null) return;
  const promo = Number(p.promoPrice);
  if (!(promo >= 0)) throw fail('Promotion price must be 0 or more');
  if (promo >= Number(standardPrice)) throw fail('Promotion price must be lower than the shop price');
  if (!p.promoEndsAt) throw fail('Promotion needs an end date');
  if (p.promoStartsAt && p.promoEndsAt <= p.promoStartsAt) throw fail('Promotion must end after it starts');
};

export const assertValidTiers = (tiers: PriceTier[]) => {
  const seen = new Set<number>();
  for (const tier of tiers) {
    if (!Number.isInteger(tier.minQty) || tier.minQty < 1) throw fail('Minimum quantity must be a whole number of 1 or more');
    if (!(Number(tier.price) >= 0)) throw fail('Price must be 0 or more');
    if (seen.has(tier.minQty)) throw fail(`Minimum quantity ${tier.minQty} is listed twice`);
    seen.add(tier.minQty);
  }
};

/** Whole percent off the shop price, for a "−20%" badge. */
export const percentOff = (regularPrice: number, price: number) =>
  regularPrice > 0 && price < regularPrice ? Math.round((1 - price / regularPrice) * 100) : 0;
