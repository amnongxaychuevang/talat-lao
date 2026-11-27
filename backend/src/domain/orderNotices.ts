import type { OrderStatus } from './orderRules';

// What a customer's phone is told (Web Push) when their bill moves on.
// Only the steps a customer cares about; packing on the shop floor stays quiet.

export type NoticeKind = 'paid' | 'confirmed' | 'shipped' | 'cancelled' | 'slip_rejected';
export type NoticeLang = 'lo' | 'en';

export interface NoticeState {
  status: OrderStatus;
  slipStatus?: string | null;
}

const ON_STATUS: Partial<Record<OrderStatus, NoticeKind>> = {
  paid: 'paid',
  confirmed: 'confirmed',
  shipped: 'shipped',
  cancelled: 'cancelled',
};

/** The notice for a change, or null. `before` is null for a bill that was just created (nothing to tell). */
export function customerNotice(before: NoticeState | null, after: NoticeState): NoticeKind | null {
  if (!before) return null;
  if (before.status !== after.status) return ON_STATUS[after.status] ?? null;
  if (before.slipStatus !== 'rejected' && after.slipStatus === 'rejected') return 'slip_rejected';
  return null;
}

const TEXT: Record<NoticeKind, Record<NoticeLang, { title: string; body: string }>> = {
  paid: {
    lo: { title: 'ຮັບເງິນແລ້ວ', body: 'ບິນ {orderNo}: ຮ້ານໄດ້ຮັບເງິນແລ້ວ ຂອບໃຈທີ່ສັ່ງຊື້' },
    en: { title: 'Payment received', body: 'Order {orderNo}: we have your payment, thank you' },
  },
  confirmed: {
    lo: { title: 'ກຳລັງກະກຽມສິນຄ້າ', body: 'ບິນ {orderNo}: ກຳລັງແພັກເຄື່ອງໃຫ້ທ່ານ' },
    en: { title: 'Getting your order ready', body: 'Order {orderNo}: your items are being packed' },
  },
  shipped: {
    lo: { title: 'ສົ່ງເຄື່ອງແລ້ວ', body: 'ບິນ {orderNo}: ສົ່ງອອກແລ້ວ{tracking}' },
    en: { title: 'Order shipped', body: 'Order {orderNo} is on its way{tracking}' },
  },
  cancelled: {
    lo: { title: 'ບິນຖືກຍົກເລີກ', body: 'ບິນ {orderNo} ຖືກຍົກເລີກແລ້ວ' },
    en: { title: 'Order cancelled', body: 'Order {orderNo} has been cancelled' },
  },
  slip_rejected: {
    lo: { title: 'ສະລິບບໍ່ຜ່ານ', body: 'ບິນ {orderNo}: ກະລຸນາກວດ ແລະ ສົ່ງສະລິບໃໝ່' },
    en: { title: 'Slip not accepted', body: 'Order {orderNo}: please check and send the slip again' },
  },
};

const TRACKING: Record<NoticeLang, string> = { lo: ' ເລກພັດສະດຸ {no}', en: ', tracking {no}' };

export const noticeLang = (lang: string | null | undefined): NoticeLang => (lang === 'en' ? 'en' : 'lo');

/** Title and body in the subscriber's language. */
export function noticeText(kind: NoticeKind, lang: NoticeLang, order: { orderNo: string; trackingNo?: string | null }) {
  const t = TEXT[kind][lang];
  const tracking = kind === 'shipped' && order.trackingNo ? TRACKING[lang].replace('{no}', order.trackingNo) : '';
  return { title: t.title, body: t.body.replace('{orderNo}', order.orderNo).replace('{tracking}', tracking) };
}
