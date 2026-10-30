import { ROLES } from '../../domain/roles';
import { billProfit, lineTotal, nextStatuses } from '../../domain/orderRules';

// One order, shaped for whoever is looking:
//  customer/guest – their bill, no cost; staff – + customer & slip info; admin – + cost & profit;
//  pack team – what to pack and where it goes, no money at all.

const baseItems = (order: any) => order.items.map((item: any) => ({
  itemId: item.itemId,
  productId: item.productId,
  sku: item.product.sku,
  name: item.product.name,
  imageUrl: item.product.imageUrl,
  qty: item.qty,
  status: item.status,
  note: item.note,
}));

const totalQty = (order: any) => order.items.reduce((t: number, i: any) => t + i.qty, 0);

export function presentForPackTeam(order: any) {
  return {
    orderId: order.orderId,
    orderNo: order.orderNo,
    status: order.status,
    courier: order.courier,
    trackingNo: order.trackingNo,
    // Needed for the parcel label
    recipientName: order.recipientName,
    contactPhone: order.contactPhone,
    shippingAddress: order.shippingAddress,
    totalQty: totalQty(order),
    confirmedAt: order.confirmedAt,
    packedAt: order.packedAt,
    shippedAt: order.shippedAt,
    items: baseItems(order),
    nextStatuses: nextStatuses(order.status, ROLES.packTeam),
  };
}

export function presentOrder(order: any, role?: string | null) {
  if (role === ROLES.packTeam) return presentForPackTeam(order);

  const isStaff = role === ROLES.admin || role === ROLES.employee;
  const isAdmin = role === ROLES.admin;

  const items = order.items.map((item: any, i: number) => ({
    ...baseItems(order)[i],
    unitPrice: Number(item.unitPrice),
    lineTotal: lineTotal({ qty: item.qty, unitPrice: Number(item.unitPrice), status: item.status }),
    ...(isAdmin ? { costPrice: Number(item.costPrice), lineCost: Number(item.costPrice) * item.qty } : {}),
  }));

  const view: any = {
    orderId: order.orderId,
    orderNo: order.orderNo,
    status: order.status,
    channel: order.channel,
    recipientName: order.recipientName,
    contactPhone: order.contactPhone,
    shippingAddress: order.shippingAddress,
    courier: order.courier,
    trackingNo: order.trackingNo,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    couponCode: order.couponCode ?? null,
    shippingCost: Number(order.shippingCost),
    totalAmount: Number(order.totalAmount),
    totalQty: totalQty(order),
    note: order.note,
    staffNote: order.staffNote,
    slipStatus: order.slipStatus,
    slipMessage: order.slipMessage,
    hasSlip: !!order.slipUrl,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    confirmedAt: order.confirmedAt,
    packedAt: order.packedAt,
    shippedAt: order.shippedAt,
    cancelledAt: order.cancelledAt,
    items,
  };

  if (isStaff) {
    view.customer = order.customer;
    view.createdBy = order.creator?.username ?? null;
    view.confirmedBy = order.confirmer?.username ?? null;
    view.slipAmount = order.slipAmount != null ? Number(order.slipAmount) : null;
    view.paymentRef = order.paymentRef;
    view.nextStatuses = nextStatuses(order.status, role as string);
  }

  if (isAdmin) {
    Object.assign(view, billProfit(
      order.items.map((i: any) => ({ qty: i.qty, unitPrice: Number(i.unitPrice), costPrice: Number(i.costPrice), status: i.status })),
      Number(order.subtotal),
      Number(order.discount),
    ));
  }

  return view;
}
