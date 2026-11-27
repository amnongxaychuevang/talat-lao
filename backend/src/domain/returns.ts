// Goods coming back after the customer got them. Each line is either put back on the shelf
// (still sellable) or written off (damaged): its cost then counts as a loss, like a stock adjustment.
import { fail } from './errors';
import { PAID_STATUSES, type OrderStatus } from './orderRules';

/** Lines that were given away (freebie) or replaced (claim) bring no money back. */
const UNCHARGED = new Set(['freebie', 'claim']);

/** Goods can come back once the customer has them: a parcel sent, or a paid bill handed over at the shop. */
export function mayReturn(order: { status: OrderStatus | string; courier: string | null }) {
  if (order.status === 'shipped') return true;
  return order.courier === 'pickup' && PAID_STATUSES.includes(order.status as OrderStatus) && order.status !== 'pack_failed';
}

export interface ReturnLineInput {
  itemId: number;
  qty: number;
  /** true: back on the shelf; false: damaged, written off. */
  restock: boolean;
}

interface BillLine {
  itemId: number;
  productId: number;
  qty: number;
  unitPrice: number | string;
  costPrice: number | string;
  status: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Checks a return against the bill and works out what it changes:
 * - goodsValue: the sale taken back (line prices, the bill discount shared out pro rata);
 * - costValue: the cost of everything that came back (cost of goods sold goes down by it);
 * - damagedCost: the cost of what is written off (a loss);
 * - restock: pieces going back on the shelf per product (negative = put back, as stock moves count).
 */
export function planReturn(
  bill: { subtotal: number | string; discount: number | string; items: BillLine[] },
  alreadyReturned: Map<number, number>,
  lines: ReturnLineInput[],
) {
  const wanted = lines.filter((l) => l.qty > 0);
  if (!wanted.length) throw fail('Choose at least one item to take back');
  const seen = new Set<number>();
  const subtotal = Number(bill.subtotal);
  const share = subtotal > 0 ? Math.max(0, subtotal - Number(bill.discount)) / subtotal : 0;

  let goodsValue = 0;
  let costValue = 0;
  let damagedCost = 0;
  const restock = new Map<number, number>();
  const items = wanted.map((l) => {
    if (seen.has(l.itemId)) throw fail('Each item can be listed once');
    seen.add(l.itemId);
    const line = bill.items.find((i) => i.itemId === l.itemId);
    if (!line) throw fail('This item is not on the bill');
    if (!Number.isInteger(l.qty) || l.qty < 1) throw fail('Quantity must be a whole number');
    const left = line.qty - (alreadyReturned.get(l.itemId) ?? 0);
    if (l.qty > left) throw fail(`At most ${left} of this item can still come back`);

    const unitPrice = UNCHARGED.has(line.status) ? 0 : Number(line.unitPrice);
    const costPrice = Number(line.costPrice);
    goodsValue += unitPrice * l.qty * share;
    costValue += costPrice * l.qty;
    if (l.restock) restock.set(line.productId, (restock.get(line.productId) ?? 0) - l.qty);
    else damagedCost += costPrice * l.qty;
    return { orderItemId: l.itemId, productId: line.productId, qty: l.qty, restock: l.restock, unitPrice, costPrice };
  });
  return { items, goodsValue: round2(goodsValue), costValue: round2(costValue), damagedCost: round2(damagedCost), restock };
}

/** What can still be refunded: what the customer paid minus what went back already. */
export function refundForReturn(suggested: number, paidTotal: number, refundedSoFar: number, requested?: number | null) {
  const max = round2(Math.max(0, paidTotal - refundedSoFar));
  const amount = requested == null ? Math.min(suggested, max) : round2(requested);
  if (amount < 0 || amount > max) throw fail(`Refund must be between 0 and ${max}`);
  return amount;
}
