import { round2 } from './money';
import { fail } from './errors';

/**
 * New cost per piece after receiving stock: weighted average of what is on the
 * shelf and this import round, so stock value = cost × qty stays true even though
 * the buying price changes every day.
 */
export const weightedAverageCost = (oldQty: number, oldCost: number, inQty: number, inCost: number) => {
  const shelf = Math.max(0, oldQty);
  const total = shelf + inQty;
  if (total <= 0) return round2(inCost);
  return round2((shelf * Number(oldCost) + inQty * Number(inCost)) / total);
};

/**
 * Cost per piece on a receiving-bill line. Only the admin may type one; otherwise
 * the line keeps what it had (when the bill is edited) or takes the product's current cost.
 */
export const importLineCost = (typed: number | undefined, canSetCost: boolean, previous: number | undefined, productCost: number) =>
  canSetCost && typed !== undefined ? Number(typed) : previous ?? Number(productCost);

/** A stock adjustment names each product once, and every line actually changes something. */
export const checkAdjustmentLines = (lines: { productId: number; qtyChange: number }[]) => {
  if (new Set(lines.map((l) => l.productId)).size !== lines.length) throw fail('Each product can appear only once');
  if (lines.some((l) => !l.qtyChange)) throw fail('Quantity change cannot be 0');
};

// "ໃກ້ໝົດ": an active product with this many pieces or fewer shows on the dashboard,
// counts on the back office menu, and is what the product list's "low stock" filter finds.
export const LOW_STOCK_AT = 5;
