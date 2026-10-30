// One shop card per product "family": the same name in the same category,
// e.g. a t-shirt sold in several colours and sizes. Each SKU stays its own
// product (own stock, cost and price); only the shop front shows them together.

export interface GroupableProduct {
  name: string;
  categoryId: number | null;
}

export const groupKey = (p: GroupableProduct) => `${p.categoryId ?? 0}|${p.name.trim().toLowerCase()}`;

/** Groups in the order their first product appears. */
export function groupProducts<T extends GroupableProduct>(products: T[]): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const p of products) {
    const key = groupKey(p);
    const items = groups.get(key);
    if (items) items.push(p);
    else groups.set(key, [p]);
  }
  return [...groups].map(([key, items]) => ({ key, items }));
}

/** Lowest and highest of the numbers, for a "₭129,000 – ₭149,000" label. */
export const priceRange = (prices: number[]) => ({ min: Math.min(...prices), max: Math.max(...prices) });

// "ຂາຍດີ" on the shop front counts what sold in this many days.
export const BEST_SELLER_DAYS = 90;

/**
 * Families ranked by pieces sold (all their colours/sizes together), best first.
 * Families that sold nothing are left out.
 */
export function rankBestSellers<T extends { productId: number }>(
  groups: { key: string; items: T[] }[],
  soldByProduct: Map<number, number>,
  limit: number,
) {
  return groups
    .map((g) => ({ ...g, soldQty: g.items.reduce((n, p) => n + (soldByProduct.get(p.productId) ?? 0), 0) }))
    .filter((g) => g.soldQty > 0)
    .sort((a, b) => b.soldQty - a.soldQty)
    .slice(0, limit)
    .map((g, i) => ({ ...g, rank: i + 1 }));
}

// Extra photos one product may have on its product page (besides its main photo).
export const MAX_PRODUCT_IMAGES = 8;
