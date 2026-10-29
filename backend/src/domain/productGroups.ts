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
