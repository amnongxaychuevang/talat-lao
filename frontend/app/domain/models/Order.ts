import type { Courier } from './Catalog';
import type { AddressModel } from './Address';

export type OrderStatus = 'pending_payment' | 'paid' | 'confirmed' | 'packed' | 'shipped' | 'pack_failed' | 'cancelled';
export type SlipStatus = 'none' | 'pending_review' | 'verified' | 'rejected';
export type OrderItemStatus = 'normal' | 'freebie' | 'claim' | 'other';

export const ORDER_STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'confirmed', 'packed', 'shipped', 'pack_failed', 'cancelled'];
export const PACK_STATUSES: OrderStatus[] = ['confirmed', 'packed', 'pack_failed', 'shipped'];
export const ITEM_STATUSES: OrderItemStatus[] = ['normal', 'freebie', 'claim', 'other'];
// Same as the server: a bill can change until it is with the pack team.
export const EDITABLE_STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'pack_failed'];

/** Badge class per status, from the design system's status colours. */
export const STATUS_BADGE: Record<OrderStatus, string> = {
  pending_payment: 'badge-warning',
  paid: 'badge-info',
  confirmed: 'badge-info',
  packed: 'badge-neutral',
  shipped: 'badge-success',
  pack_failed: 'badge-danger',
  cancelled: 'badge-neutral',
};

export interface OrderItem {
  itemId: number;
  productId: number;
  sku: string;
  name: string;
  nameEn?: string | null;
  imageUrl: string | null;
  qty: number;
  status: OrderItemStatus;
  note: string | null;
  /** Pieces of this line already brought back. */
  returnedQty?: number;
  /** The signed-in customer's own delivered line: they may review it (again = edit). */
  canReview?: boolean;
  myReview?: { rating: number; comment: string | null } | null;
  // Not sent to the pack team
  unitPrice?: number;
  lineTotal?: number;
  // Admin only
  costPrice?: number;
  lineCost?: number;
}

/** An order as the API shapes it for the viewer (the pack team gets no money fields). */
export type PaymentMethod = 'transfer' | 'cod';

/** Paid on delivery and the money is not with the shop yet. */
export const codAwaitingMoney = (o: Pick<Order, 'paymentMethod' | 'paidAt' | 'status'>) =>
  o.paymentMethod === 'cod' && !o.paidAt && o.status !== 'cancelled';

export interface Order {
  orderId: number;
  shopId?: number;
  shopName?: string | null;
  shopNameEn?: string | null;
  shopSlug?: string | null;
  orderNo: string;
  status: OrderStatus;
  channel?: 'online' | 'staff';
  recipientName: string;
  contactPhone: string;
  shippingAddress: string;
  courier: Courier | null;
  /** The courier branch the customer collects at (none for pick-up at the shop). */
  destinationBranch: string | null;
  /** transfer: slip first; cod: the courier collects the cash (pack team sees codAmount). */
  paymentMethod?: PaymentMethod;
  codAmount?: number | null;
  /** Staff: where order e-mails go (empty = none). */
  contactEmail?: string | null;
  trackingNo: string | null;
  totalQty: number;
  items: OrderItem[];
  subtotal?: number;
  discount?: number;
  /** Loyalty points spent on this bill and what they took off (part of `discount`). */
  pointsUsed?: number;
  pointsDiscount?: number;
  /** Money off from a "buy X get Y free" deal (inside discount), and its name. */
  dealDiscount?: number;
  dealName?: string | null;
  /** facebook_cf = made from a Facebook "CF" comment or message. */
  source?: string | null;
  shippingCost?: number;
  totalAmount?: number;
  note?: string | null;
  staffNote?: string | null;
  slipStatus?: SlipStatus;
  slipMessage?: string | null;
  /** Shop coupon used at checkout; its discount is in `discount`. */
  couponCode?: string | null;
  hasSlip?: boolean;
  createdAt?: string;
  paidAt?: string | null;
  confirmedAt?: string | null;
  packedAt?: string | null;
  shippedAt?: string | null;
  cancelledAt?: string | null;
  /** A paid bill that was cancelled: what went back to the customer (0 = kept) and when. */
  refundAmount?: number | null;
  refundedAt?: string | null;
  refundNote?: string | null;
  /** Admin: goods may come back now (delivered, or a paid bill handed over at the shop). */
  canReturn?: boolean;
  /** Admin: a delivered COD parcel whose cash the courier still has to hand over. */
  canCollectCod?: boolean;
  returns?: OrderReturn[];
  // Staff
  customer?: { userId: number; username: string; fullName: string | null; phone: string | null } | null;
  createdBy?: string | null;
  confirmedBy?: string | null;
  slipAmount?: number | null;
  paymentRef?: string | null;
  nextStatuses?: OrderStatus[];
  // Admin
  totalCost?: number;
  profit?: number;
}

export interface CartLine {
  productId: number;
  qty: number;
}

export interface CheckoutInput {
  items: CartLine[];
  courier: Exclude<Courier, 'pickup'>;
  recipientName: string;
  contactPhone: string;
  address?: AddressModel;
  shippingAddress?: string;
  destinationBranch: string;
  paymentMethod?: PaymentMethod;
  /** Signed-in customers: points to spend (the server caps them). */
  usePoints?: number;
  /** Optional: order e-mails (received, paid, shipped…) go here, in `lang`. */
  contactEmail?: string;
  lang?: 'lo' | 'en';
  note?: string;
  /** Checked and counted again by the server when the order is placed. */
  couponCode?: string;
}

export interface PosOrderInput {
  customerId?: number;
  items: CartLine[];
  courier?: Courier;
  recipientName?: string;
  contactPhone?: string;
  shippingAddress?: string;
  destinationBranch?: string;
  paymentMethod?: PaymentMethod;
  discount?: number;
  note?: string;
  staffNote?: string;
  paid?: boolean;
}

export interface BillLineInput {
  itemId?: number;
  productId: number;
  qty: number;
  unitPrice?: number;
  status?: OrderItemStatus;
  note?: string;
}

export interface BillUpdateInput {
  items?: BillLineInput[];
  discount?: number;
  shippingCost?: number;
  courier?: Courier;
  destinationBranch?: string;
  staffNote?: string;
  recipientName?: string;
  contactPhone?: string;
  shippingAddress?: string;
}

/** One thing the back office should hear about. */
export interface ActivityItem {
  orderId: number;
  orderNo: string;
  recipientName: string;
  at: string;
  totalAmount?: number;
}

export interface OrderActivity {
  /** Server time: send it back as the next `since`. */
  now: string;
  newOrders: ActivityItem[];
  newSlips: ActivityItem[];
  toPack: ActivityItem[];
}

/**
 * A Lao phone as WhatsApp wants it (country code, digits only), or null if it is not a phone.
 * "020 5551 2345" / "02055512345" / "2055512345" / "+856 20 5551 2345" → "8562055512345".
 */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (digits.startsWith('856')) return digits;
  if (digits.startsWith('0')) return `856${digits.slice(1)}`;
  return `856${digits}`;
}

/** Which ready-made WhatsApp message fits a bill best right now. */
export type WhatsAppTemplate = 'pay' | 'slip_rejected' | 'paid' | 'shipped' | 'ready_pickup';
export function suggestedWhatsApp(order: Pick<Order, 'status' | 'slipStatus' | 'courier' | 'paymentMethod'>): WhatsAppTemplate | null {
  if (order.status === 'pending_payment' && order.paymentMethod === 'cod') return null; // nothing to pay yet
  if (order.status === 'cancelled') return null;
  if (order.status === 'pending_payment') return order.slipStatus === 'rejected' ? 'slip_rejected' : 'pay';
  if (order.status === 'shipped') return order.courier === 'pickup' ? 'ready_pickup' : 'shipped';
  return 'paid';
}

/** Same rule as the server: the customer may cancel before paying or sending a slip for checking. */
export function customerMayCancel(order: Pick<Order, 'status' | 'slipStatus'>) {
  return order.status === 'pending_payment' && (!order.slipStatus || order.slipStatus === 'none' || order.slipStatus === 'rejected');
}

/**
 * When an unpaid online bill will be cancelled by itself (stock back), or null when it will not:
 * paid, slip waiting, opened by staff, or the shop set 0 hours.
 */
export function payBy(order: Pick<Order, 'status' | 'slipStatus' | 'channel' | 'createdAt' | 'paymentMethod'>, hours: number): Date | null {
  if (!(hours > 0) || order.paymentMethod === 'cod' || order.channel !== 'online' || !order.createdAt || !customerMayCancel(order)) return null;
  return new Date(new Date(order.createdAt).getTime() + hours * 3_600_000);
}

/** Goods brought back after delivery; each line went back on the shelf or was written off. */
export interface OrderReturn {
  returnId: number;
  returnNo: string;
  createdAt: string;
  refundAmount: number;
  note: string | null;
  createdBy?: string | null;
  items: { orderItemId: number; productId: number; qty: number; restock: boolean }[];
}

export interface ReturnInput {
  lines: { itemId: number; qty: number; restock: boolean }[];
  refundAmount: number;
  note?: string;
}
