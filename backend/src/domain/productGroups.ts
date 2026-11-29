// One shop card per product "family": the same name in the same category of the same shop,
// e.g. a t-shirt sold in several colours and sizes. Two shops selling the same name stay two cards:
// a card is bought from one shop. Each SKU stays its own
// product (own stock, cost and price); only the shop front shows them together.

export interface GroupableProduct {
  name: string;
  categoryId: number | null;
  shopId?: number | null;
}

export const groupKey = (p: GroupableProduct) =>
  `${p.shopId != null ? `s${p.shopId}|` : ''}${p.categoryId ?? 0}|${p.name.trim().toLowerCase()}`;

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
// Only lines the customer paid for count as sold: freebies and claim replacements are not sales.
export const SOLD_LINE_STATUSES = ['normal', 'other'] as const;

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

// ─── Shop front: sort and filter the family cards ─────────────────────────
export const SHOP_SORTS = ['recommended', 'newest', 'best_selling', 'price_asc', 'price_desc'] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];

export interface ShopFilter {
  sort?: ShopSort;
  inStock?: boolean;
  onSale?: boolean;
  /** Price range in kip for the viewer's price: a card shows when any of its prices falls inside. */
  minPrice?: number;
  maxPrice?: number;
}

/** What sorting and filtering need to know about a card. */
export interface SortableGroup {
  minPrice: number;
  maxPrice: number;
  inStock: boolean;
  onSale: boolean;
  /** When its newest colour/size was added. */
  newestAt: number;
  soldQty: number;
}

/**
 * Cards that pass the filter, in the asked order. "recommended" keeps the shop's own order
 * (category order, then name); ties in the other orders keep it too (stable sort).
 */
export function sortAndFilterGroups<T extends SortableGroup>(groups: T[], f: ShopFilter): T[] {
  const kept = groups.filter((g) =>
    (!f.inStock || g.inStock)
    && (!f.onSale || g.onSale)
    && (f.minPrice == null || g.maxPrice >= f.minPrice)
    && (f.maxPrice == null || g.minPrice <= f.maxPrice));
  const by: Record<ShopSort, ((a: T, b: T) => number) | null> = {
    recommended: null,
    newest: (a, b) => b.newestAt - a.newestAt,
    best_selling: (a, b) => b.soldQty - a.soldQty,
    price_asc: (a, b) => a.minPrice - b.minPrice,
    price_desc: (a, b) => b.maxPrice - a.maxPrice,
  };
  const compare = by[f.sort ?? 'recommended'];
  // Sold-out cards go last in every order, so the first screen is things one can buy.
  const soldOutLast = (a: T, b: T) => Number(b.inStock) - Number(a.inStock);
  return [...kept].sort((a, b) => soldOutLast(a, b) || (compare ? compare(a, b) : 0));
}
