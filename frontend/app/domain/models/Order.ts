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
  imageUrl: string | null;
  qty: number;
  status: OrderItemStatus;
  note: string | null;
  // Not sent to the pack team
  unitPrice?: number;
  lineTotal?: number;
  // Admin only
  costPrice?: number;
  lineCost?: number;
}

/** An order as the API shapes it for the viewer (the pack team gets no money fields). */
export interface Order {
  orderId: number;
  orderNo: string;
  status: OrderStatus;
  channel?: 'online' | 'staff';
  recipientName: string;
  contactPhone: string;
  shippingAddress: string;
  courier: Courier | null;
  trackingNo: string | null;
  totalQty: number;
  items: OrderItem[];
  subtotal?: number;
  discount?: number;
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
export function suggestedWhatsApp(order: Pick<Order, 'status' | 'slipStatus' | 'courier'>): WhatsAppTemplate | null {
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
export function payBy(order: Pick<Order, 'status' | 'slipStatus' | 'channel' | 'createdAt'>, hours: number): Date | null {
  if (!(hours > 0) || order.channel !== 'online' || !order.createdAt || !customerMayCancel(order)) return null;
  return new Date(new Date(order.createdAt).getTime() + hours * 3_600_000);
}
