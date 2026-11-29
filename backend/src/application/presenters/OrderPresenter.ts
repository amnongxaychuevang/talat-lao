import { mayReview } from '../../domain/reviews';
import { ROLES } from '../../domain/roles';
import { billProfit, lineTotal, mayCollectCod, nextStatuses } from '../../domain/orderRules';
import { mayReturn } from '../../domain/returns';

// One order, shaped for whoever is looking:
//  customer/guest – their bill, no cost; staff – + customer & slip info; admin – + cost & profit;
//  pack team – what to pack and where it goes, no money at all.

const baseItems = (order: any) => order.items.map((item: any) => ({
  itemId: item.itemId,
  productId: item.productId,
  sku: item.product.sku,
  name: item.product.name,
  nameEn: item.product.nameEn ?? null,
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
    destinationBranch: order.destinationBranch ?? null,
    totalQty: totalQty(order),
    confirmedAt: order.confirmedAt,
    packedAt: order.packedAt,
    shippedAt: order.shippedAt,
    items: baseItems(order),
    nextStatuses: nextStatuses(order.status, ROLES.packTeam, order),
    // The one sum the pack team sees: what the courier must collect, written on the parcel.
    paymentMethod: order.paymentMethod,
    codAmount: order.paymentMethod === 'cod' ? Number(order.totalAmount) : null,
  };
}

/** `viewerId`: the signed-in customer looking at their own bill (lets them review delivered lines). */
export function presentOrder(order: any, role?: string | null, viewerId?: number | null) {
  if (role === ROLES.packTeam) return presentForPackTeam(order);

  const isStaff = role === ROLES.admin || role === ROLES.employee;
  const isAdmin = role === ROLES.admin;

  const items = order.items.map((item: any, i: number) => ({
    ...baseItems(order)[i],
    unitPrice: Number(item.unitPrice),
    lineTotal: lineTotal({ qty: item.qty, unitPrice: Number(item.unitPrice), status: item.status }),
    ...(isAdmin ? { costPrice: Number(item.costPrice), lineCost: Number(item.costPrice) * item.qty } : {}),
    ...(role === ROLES.customer ? {
      canReview: mayReview(order, item, viewerId),
      myReview: item.review ? { rating: item.review.rating, comment: item.review.comment } : null,
    } : {}),
    returnedQty: (order.returns ?? []).reduce((t: number, r: any) => t + r.items.filter((x: any) => x.orderItemId === item.itemId).reduce((n: number, x: any) => n + x.qty, 0), 0),
  }));

  const view: any = {
    orderId: order.orderId,
    shopId: order.shopId ?? 1,
    shopName: order.shop?.name ?? null,
    shopNameEn: order.shop?.nameEn ?? null,
    shopSlug: order.shop?.slug ?? null,
    orderNo: order.orderNo,
    status: order.status,
    channel: order.channel,
    recipientName: order.recipientName,
    contactPhone: order.contactPhone,
    shippingAddress: order.shippingAddress,
    contactEmail: order.contactEmail ?? null,
    courier: order.courier,
    paymentMethod: order.paymentMethod,
    destinationBranch: order.destinationBranch ?? null,
    trackingNo: order.trackingNo,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    pointsUsed: order.pointsUsed ?? 0,
    pointsDiscount: Number(order.pointsDiscount ?? 0),
    dealDiscount: Number(order.dealDiscount ?? 0),
    dealName: order.dealName ?? null,
    source: order.source ?? null,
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
    refundAmount: order.refundAmount == null ? null : Number(order.refundAmount),
    refundedAt: order.refundedAt ?? null,
    refundNote: order.refundNote ?? null,
    items,
  };

  if (isStaff) {
    view.customer = order.customer;
    view.createdBy = order.creator?.username ?? null;
    view.confirmedBy = order.confirmer?.username ?? null;
    view.slipAmount = order.slipAmount != null ? Number(order.slipAmount) : null;
    view.paymentRef = order.paymentRef;
    view.nextStatuses = nextStatuses(order.status, role as string, order).filter((s) => !(s === 'cancelled' && order.returns?.length));
    view.canReturn = isAdmin && mayReturn(order);
    view.canCollectCod = isAdmin && mayCollectCod(order);
  }
  // Goods brought back: everyone who sees the bill sees what came back and the money returned.
  view.returns = (order.returns ?? []).map((r: any) => ({
    returnId: r.returnId,
    returnNo: r.returnNo,
    createdAt: r.createdAt,
    refundAmount: Number(r.refundAmount),
    note: r.note,
    ...(isStaff ? { createdBy: r.creator?.username ?? null } : {}),
    items: r.items.map((x: any) => ({ orderItemId: x.orderItemId, productId: x.productId, qty: x.qty, restock: x.restock })),
  }));

  if (isAdmin) {
    Object.assign(view, billProfit(
      order.items.map((i: any) => ({ qty: i.qty, unitPrice: Number(i.unitPrice), costPrice: Number(i.costPrice), status: i.status })),
      Number(order.subtotal),
      Number(order.discount),
    ));
  }

  return view;
}
