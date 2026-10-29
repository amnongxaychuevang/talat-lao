import { round2 } from './money';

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
