import { ROLES, Role } from './roles';
import { round2 } from './money';
import { digitsOnly } from './address';

/**
 * Cancelling a bill the shop was already paid for: how much goes back. By default all the customer paid;
 * less (a fee kept) or 0 (kept as credit) when the shop says so, never more than was paid.
 */
export function refundFor(paidTotal: number, requested?: number | null) {
  const amount = requested == null ? paidTotal : Math.round(requested * 100) / 100;
  if (amount < 0 || amount > paidTotal) throw Object.assign(new Error('Refund must be between 0 and the amount paid'), { statusCode: 400 });
  return amount;
}

export type OrderStatus = 'pending_payment' | 'paid' | 'confirmed' | 'packed' | 'shipped' | 'pack_failed' | 'cancelled';
export type OrderItemStatus = 'normal' | 'freebie' | 'claim' | 'other';

/** How the customer pays: transfer first (slip), or cash on delivery collected by the courier. */
export type PaymentMethod = 'transfer' | 'cod';

/** What the status rules need to know about a bill besides its status. */
export interface PaymentFacts { paymentMethod?: string | null; paidAt?: unknown }

/** A cash-on-delivery bill whose money has not reached the shop yet. */
export const codAwaitingMoney = (o: PaymentFacts & { status: OrderStatus }) =>
  o.paymentMethod === 'cod' && !o.paidAt && o.status !== 'cancelled';

/** The courier handed over the money of a delivered COD parcel: the shop records it once. */
export const mayCollectCod = (o: PaymentFacts & { status: OrderStatus }) =>
  o.paymentMethod === 'cod' && !o.paidAt && o.status === 'shipped';

// Money has been received for these (reports, cash ledger, customer ranking).
export const PAID_STATUSES: OrderStatus[] = ['paid', 'confirmed', 'packed', 'shipped', 'pack_failed'];

// What the pack team works on. Bills reach them only after an admin confirms.
export const PACK_STATUSES: OrderStatus[] = ['confirmed', 'packed', 'pack_failed', 'shipped'];

// Staff can edit a bill until it is sent to the pack team (or the pack team sends it back).
export const EDITABLE_STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'pack_failed'];

// Freebie and claim lines are sent but not charged.
export const UNCHARGED_ITEM_STATUSES: OrderItemStatus[] = ['freebie', 'claim'];

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['paid', 'cancelled'],
  paid: ['confirmed', 'pending_payment', 'cancelled'],
  confirmed: ['packed', 'pack_failed', 'cancelled'],
  packed: ['shipped', 'pack_failed', 'cancelled'],
  pack_failed: ['confirmed', 'cancelled'],
  shipped: [],
  cancelled: [],
};

const PACK_ROLES: Role[] = [ROLES.admin, ROLES.packTeam];

// Who may move a bill INTO each status.
const ROLES_FOR_TARGET: Record<OrderStatus, Role[]> = {
  pending_payment: [ROLES.admin, ROLES.employee], // slip turned out wrong
  paid: [ROLES.admin, ROLES.employee],            // slip checked by hand / paid at the counter
  confirmed: [ROLES.admin],                       // only admin sends a bill to the pack team
  packed: PACK_ROLES,
  pack_failed: PACK_ROLES,
  shipped: PACK_ROLES,
  cancelled: [ROLES.admin, ROLES.employee],
};

/** Customers see their own bills, the pack team only bills sent to packing, the sales desk all. */
export const canSeeOrder = (order: { customerId: number | null; status: OrderStatus }, viewer: { userId: number; role: string } | null | undefined) => {
  if (viewer?.role === ROLES.customer) return order.customerId === viewer.userId;
  if (viewer?.role === ROLES.packTeam) return PACK_STATUSES.includes(order.status);
  return !!viewer;
};

/** Guests prove a bill is theirs with the phone number given at checkout. */
export const guestOwnsOrder = (order: { contactPhone: string | null }, phone: string | null | undefined) => {
  const given = digitsOnly(phone);
  return !!given && digitsOnly(order.contactPhone) === given;
};

// Cash on delivery adds two steps: sent to packing without payment first, and cancelled after
// shipping when the customer refused the parcel (money never came, the goods come back).
const extraMoves = (from: OrderStatus, o?: PaymentFacts): OrderStatus[] => {
  if (o?.paymentMethod !== 'cod') return [];
  if (from === 'pending_payment') return ['confirmed'];
  if (from === 'shipped' && !o.paidAt) return ['cancelled'];
  return [];
};
// A COD bill is never marked paid by hand: its money is recorded when the courier hands it over.
const movesFrom = (from: OrderStatus, o?: PaymentFacts): OrderStatus[] => [
  ...TRANSITIONS[from].filter((to) => !(o?.paymentMethod === 'cod' && to === 'paid')),
  ...extraMoves(from, o),
];
export const canMove = (from: OrderStatus, to: OrderStatus, o?: PaymentFacts) => movesFrom(from, o).includes(to);
export const mayMoveTo = (role: string, to: OrderStatus) => ROLES_FOR_TARGET[to].includes(role as Role);
export const nextStatuses = (from: OrderStatus, role: string, o?: PaymentFacts) =>
  movesFrom(from, o).filter((to) => mayMoveTo(role, to));

export interface BillLine {
  qty: number;
  unitPrice: number;
  costPrice: number;
  status: OrderItemStatus;
}

export const isCharged = (line: Pick<BillLine, 'status'>) => !UNCHARGED_ITEM_STATUSES.includes(line.status);

export const lineTotal = (line: Pick<BillLine, 'qty' | 'unitPrice' | 'status'>) =>
  isCharged(line) ? round2(Number(line.unitPrice) * line.qty) : 0;

/** subtotal = charged goods; discount never goes above the goods; total = what to transfer. */
export const billTotals = (lines: Pick<BillLine, 'qty' | 'unitPrice' | 'status'>[], discount: number, shippingCost: number) => {
  const subtotal = round2(lines.reduce((total, line) => total + lineTotal(line), 0));
  const appliedDiscount = round2(Math.min(Math.max(0, Number(discount || 0)), subtotal));
  const shipping = round2(Math.max(0, Number(shippingCost || 0)));
  return {
    subtotal,
    discount: appliedDiscount,
    shippingCost: shipping,
    totalAmount: round2(subtotal - appliedDiscount + shipping),
  };
};

/** Profit of one bill: goods money after discount minus cost of every piece sent (freebies too). Shipping is left out. */
export const billProfit = (lines: BillLine[], subtotal: number, discount: number) => {
  const totalCost = round2(lines.reduce((total, line) => total + Number(line.costPrice) * line.qty, 0));
  return { totalCost, profit: round2(Number(subtotal) - Number(discount) - totalCost) };
};

// Pieces per product, for stock moves.
export const qtyByProduct = (lines: { productId: number; qty: number }[]) => {
  const map = new Map<number, number>();
  for (const line of lines) map.set(line.productId, (map.get(line.productId) || 0) + line.qty);
  return map;
};

// Positive = take from stock, negative = put back.
export const stockDeltas = (before: { productId: number; qty: number }[], after: { productId: number; qty: number }[]) => {
  const oldQty = qtyByProduct(before);
  const newQty = qtyByProduct(after);
  const deltas = new Map<number, number>();
  for (const productId of new Set([...oldQty.keys(), ...newQty.keys()])) {
    const delta = (newQty.get(productId) || 0) - (oldQty.get(productId) || 0);
    if (delta !== 0) deltas.set(productId, delta);
  }
  return deltas;
};

// ─── Bills nobody paid for ──────────────────────────────
// Stock is taken when the order is placed, so an unpaid online bill must give it back in time.
export const DEFAULT_UNPAID_CANCEL_HOURS = 24;

interface UnpaidCheck { status: OrderStatus; channel: string; slipStatus?: string | null; createdAt: Date; paymentMethod?: string | null }

/** No slip waiting to be checked (none sent, or the one sent was rejected). */
const noSlipWaiting = (o: { slipStatus?: string | null }) => !o.slipStatus || o.slipStatus === 'none' || o.slipStatus === 'rejected';

/**
 * An online bill still unpaid `hours` after it was placed, with no slip waiting: it is cancelled by itself.
 * Bills staff opened (POS) are left alone: those customers often pay later by arrangement. 0 hours = never.
 */
export const isOverdueUnpaid = (order: UnpaidCheck, hours: number, now: Date = new Date()) =>
  hours > 0
  && order.status === 'pending_payment'
  && order.channel === 'online'
  && order.paymentMethod !== 'cod' // paid on delivery: nothing to wait for
  && noSlipWaiting(order)
  && now.getTime() - new Date(order.createdAt).getTime() >= hours * 3_600_000;

/** The customer (or guest) may cancel their own bill only before paying or sending a slip for checking. */
export const customerMayCancel = (order: { status: OrderStatus; slipStatus?: string | null }) =>
  order.status === 'pending_payment' && noSlipWaiting(order);
