// A marketplace cart may hold goods from several shops. Customers pay each shop directly and each
// shop packs and ships its own parcel, so checkout makes one bill per shop (same buyer, address and
// courier), all in one transaction: either every bill is placed or none is.

export interface ShopBillLines<L> {
  shopId: number;
  lines: L[];
}

/** The cart's lines grouped by the shop that sells them, shops in the order they first appear. */
export function splitByShop<L extends { productId: number }>(lines: L[], shopOf: Map<number, number>): ShopBillLines<L>[] {
  const groups = new Map<number, L[]>();
  for (const line of lines) {
    const shopId = shopOf.get(line.productId);
    if (!shopId) throw new Error(`No shop for product ${line.productId}`);
    const list = groups.get(shopId) ?? [];
    list.push(line);
    groups.set(shopId, list);
  }
  return [...groups.entries()].map(([shopId, list]) => ({ shopId, lines: list }));
}

/** Goods total per category for these lines (for a coupon limited to one category). */
export function totalsByCategory(
  lines: { productId: number; unitPrice: number; qty: number }[],
  categoryOf: Map<number, number | null>,
): Map<number | null, number> {
  const out = new Map<number | null, number>();
  for (const line of lines) {
    const category = categoryOf.get(line.productId) ?? null;
    out.set(category, (out.get(category) ?? 0) + line.unitPrice * line.qty);
  }
  return out;
}
