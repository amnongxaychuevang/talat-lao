import { fail } from './errors';

export interface PriceTier {
  minQty: number;
  price: number;
}

/**
 * Price per piece for one customer: the highest step whose minQty is reached.
 * No step reached (or no price list at all) = shop front price.
 * e.g. steps [1→90, 10→80, 100→70]: 5 pcs → 90, 12 pcs → 80, 150 pcs → 70.
 */
export const unitPriceFor = (standardPrice: number, tiers: PriceTier[] | undefined, qty: number): number => {
  let price = Number(standardPrice);
  const sorted = [...(tiers || [])].sort((a, b) => a.minQty - b.minQty);
  for (const tier of sorted) {
    if (qty >= tier.minQty) price = Number(tier.price);
  }
  return price;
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
