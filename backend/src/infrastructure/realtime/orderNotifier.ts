import orderEventHub from './OrderEventHub';
import pushSubscriptionRepository from '../repositories/PushSubscriptionRepository';
import { sendPush } from '../push/WebPush';
import { customerNotice, noticeLang, noticeText, type NoticeState } from '../../domain/orderNotices';
import type { OrderStatus } from '../../domain/orderRules';
import { orderEmail, orderEmailKind } from '../../domain/orderEmails';
import { trackingLink } from '../../domain/shipping';
import { isEmailEnabled, sendEmail, shopUrl } from '../email/EmailSender';
import shopProfileRepository from '../repositories/ShopProfileRepository';
import shippingRepository from '../repositories/ShippingRepository';
import { syncLoyalty } from './loyaltySync';

export interface ChangedOrder extends NoticeState {
  orderId: number;
  shopId?: number | null;
  orderNo: string;
  customerId: number | null;
  contactPhone: string;
  trackingNo?: string | null;
  // For e-mails (present on bills read with their lines).
  channel?: string;
  contactEmail?: string | null;
  noticeLang?: string | null;
  recipientName?: string;
  totalAmount?: unknown;
  shippingCost?: unknown;
  discount?: unknown;
  paymentMethod?: string | null;
  refundAmount?: unknown;
  courier?: string | null;
  items?: { qty: number; unitPrice: unknown; status?: string; product?: { name: string; nameEn?: string | null } | null }[];
}

/**
 * After a bill changed: open pages that may see it reload it (live), and the customer's
 * phones get a push for the steps they care about. Never throws: the change is already saved.
 * `before` is null for a new bill.
 */
export function orderChanged(before: NoticeState | null, after: ChangedOrder) {
  try {
    orderEventHub.publish({
      orderId: after.orderId,
      shopId: after.shopId ?? 1,
      customerId: after.customerId,
      statuses: [before?.status, after.status].filter(Boolean) as OrderStatus[],
    });
  } catch (err) {
    console.error('Live order update failed:', err);
  }
  void syncLoyalty(after as any).catch((err) => console.error('Loyalty points update failed:', err));
  const kind = customerNotice(before, after);
  if (kind) void pushToCustomer(kind, after).catch((err) => console.error('Push notification failed:', err));
  const emailKind = orderEmailKind(before, after);
  if (emailKind && after.contactEmail && isEmailEnabled()) {
    void emailCustomer(emailKind, after).catch((err) => console.error('Order e-mail failed:', err));
  }
}

async function emailCustomer(kind: NonNullable<ReturnType<typeof orderEmailKind>>, order: ChangedOrder) {
  const lang = noticeLang(order.noticeLang);
  const [profile, rate] = await Promise.all([
    shopProfileRepository.get(),
    order.courier ? shippingRepository.find(order.courier) : Promise.resolve(null),
  ]);
  const shopName = (lang === 'en' ? profile.nameEn || profile.name : profile.name || profile.nameEn) || (lang === 'en' ? 'TalatLao' : 'ຕະຫຼາດລາວ');
  const orderUrl = `${shopUrl()}/track?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(order.contactPhone)}`;
  const mail = orderEmail(kind, lang, {
    orderNo: order.orderNo,
    recipientName: order.recipientName ?? '',
    totalAmount: Number(order.totalAmount ?? 0),
    shippingCost: Number(order.shippingCost ?? 0),
    discount: Number(order.discount ?? 0),
    paymentMethod: order.paymentMethod,
    trackingNo: order.trackingNo,
    refundAmount: order.refundAmount == null ? null : Number(order.refundAmount),
    items: (order.items ?? []).map((i) => ({
      name: (lang === 'en' ? i.product?.nameEn || i.product?.name : i.product?.name) ?? '',
      qty: i.qty,
      lineTotal: i.status === 'freebie' || i.status === 'claim' ? 0 : Number(i.unitPrice) * i.qty,
    })),
  }, { shopName, orderUrl, courierTrackingUrl: trackingLink(rate?.trackingUrl, order.trackingNo) });
  await sendEmail(order.contactEmail as string, mail, shopName);
}

async function pushToCustomer(kind: NonNullable<ReturnType<typeof customerNotice>>, order: ChangedOrder) {
  const subs = await pushSubscriptionRepository.forOrder(order);
  const gone: number[] = [];
  await Promise.all(subs.map(async (sub) => {
    // A signed-in customer opens their bills; a guest opens the tracking page of this bill.
    const url = sub.userId && sub.userId === order.customerId
      ? '/account/orders'
      : `/track?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(order.contactPhone)}`;
    const text = noticeText(kind, noticeLang(sub.lang), order);
    try {
      if ((await sendPush(sub, { ...text, url, tag: `order-${order.orderId}` })) === 'gone') gone.push(sub.id);
    } catch (err) {
      console.error('Push to one device failed:', err);
    }
  }));
  if (gone.length) await pushSubscriptionRepository.removeIds(gone);
}
