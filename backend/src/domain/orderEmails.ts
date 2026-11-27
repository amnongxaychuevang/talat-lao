import { customerNotice, type NoticeKind, type NoticeLang, type NoticeState } from './orderNotices';

// E-mails to the customer about their bill: the same steps as phone notices, plus "order received"
// for online orders (with how to pay). Text and simple HTML, both from here.

export type EmailKind = 'placed' | NoticeKind;

/** Which e-mail a change sends, or null. `before` is null for a bill that was just created. */
export function orderEmailKind(before: NoticeState | null, after: NoticeState & { channel?: string }): EmailKind | null {
  if (!before) return after.channel === 'online' ? 'placed' : null;
  return customerNotice(before, after);
}

export interface EmailOrder {
  orderNo: string;
  recipientName: string;
  totalAmount: number;
  /** Shipping (and discount) so the lines add up to the total. */
  shippingCost?: number;
  discount?: number;
  paymentMethod?: string | null;
  trackingNo?: string | null;
  refundAmount?: number | null;
  items: { name: string; qty: number; lineTotal: number }[];
}

export interface EmailContext {
  shopName: string;
  /** The customer's page for this bill (pay, slip, status). */
  orderUrl: string;
  /** The courier's own tracking page, when the shop set one. */
  courierTrackingUrl?: string | null;
}

const kip = (n: number) => `₭${Math.round(n).toLocaleString('en-US')}`;

const T = {
  lo: {
    hello: 'ສະບາຍດີ {name}',
    subject: {
      placed: 'ໄດ້ຮັບອໍເດີ {orderNo} ແລ້ວ', paid: 'ຮັບເງິນແລ້ວ · {orderNo}', confirmed: 'ກຳລັງກະກຽມສິນຄ້າ · {orderNo}',
      shipped: 'ສົ່ງເຄື່ອງແລ້ວ · {orderNo}', cancelled: 'ອໍເດີ {orderNo} ຖືກຍົກເລີກ', slip_rejected: 'ສະລິບບໍ່ຜ່ານ · {orderNo}',
    },
    lead: {
      placed: 'ຂອບໃຈທີ່ສັ່ງຊື້. ຮ້ານໄດ້ຮັບອໍເດີ {orderNo} ແລ້ວ.',
      paid: 'ຮ້ານໄດ້ຮັບເງິນສຳລັບອໍເດີ {orderNo} ແລ້ວ. ຈະແພັກ ແລະ ສົ່ງໃຫ້ໄວທີ່ສຸດ.',
      confirmed: 'ອໍເດີ {orderNo} ກຳລັງແພັກສິນຄ້າ.',
      shipped: 'ອໍເດີ {orderNo} ສົ່ງອອກແລ້ວ.',
      cancelled: 'ອໍເດີ {orderNo} ຖືກຍົກເລີກແລ້ວ.',
      slip_rejected: 'ສະລິບຂອງອໍເດີ {orderNo} ບໍ່ຜ່ານການກວດ. ກະລຸນາກວດ ແລະ ສົ່ງສະລິບໃໝ່.',
    },
    pay_transfer: 'ກະລຸນາໂອນ {total} ແລ້ວອັບໂຫຼດສະລິບໃນໜ້າອໍເດີ.',
    pay_cod: 'ເກັບເງິນປາຍທາງ: ຈ່າຍ {total} ໃຫ້ຂົນສົ່ງເມື່ອຮັບເຄື່ອງ.',
    tracking: 'ເລກພັດສະດຸ: {no}',
    track_courier: 'ຕິດຕາມພັດສະດຸ',
    refund: 'ເງິນທີ່ຄືນໃຫ້: {amount}',
    total: 'ຍອດລວມ',
    shipping: 'ຄ່າສົ່ງ',
    discount: 'ສ່ວນຫຼຸດ',
    open: 'ເບິ່ງອໍເດີ',
    footer: 'ອີເມວນີ້ສົ່ງອັດຕະໂນມັດຈາກ {shop}.',
  },
  en: {
    hello: 'Hello {name}',
    subject: {
      placed: 'Order {orderNo} received', paid: 'Payment received · {orderNo}', confirmed: 'Getting your order ready · {orderNo}',
      shipped: 'Order shipped · {orderNo}', cancelled: 'Order {orderNo} cancelled', slip_rejected: 'Slip not accepted · {orderNo}',
    },
    lead: {
      placed: 'Thank you for your order. We have received order {orderNo}.',
      paid: 'We have your payment for order {orderNo}. We will pack and send it soon.',
      confirmed: 'Order {orderNo} is being packed.',
      shipped: 'Order {orderNo} is on its way.',
      cancelled: 'Order {orderNo} has been cancelled.',
      slip_rejected: 'The slip for order {orderNo} was not accepted. Please check it and send it again.',
    },
    pay_transfer: 'Please transfer {total}, then upload the slip on your order page.',
    pay_cod: 'Cash on delivery: pay {total} to the courier when you collect.',
    tracking: 'Tracking number: {no}',
    track_courier: 'Track the parcel',
    refund: 'Refunded: {amount}',
    total: 'Total',
    shipping: 'Shipping',
    discount: 'Discount',
    open: 'View order',
    footer: 'This e-mail was sent automatically by {shop}.',
  },
} as const;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Subject, plain text and HTML in the customer's language. Everything the customer or shop typed is escaped. */
export function orderEmail(kind: EmailKind, lang: NoticeLang, order: EmailOrder, ctx: EmailContext) {
  const t = T[lang];
  const v = { orderNo: order.orderNo, name: order.recipientName, total: kip(order.totalAmount), shop: ctx.shopName };
  const lines: string[] = [fill(t.lead[kind], v)];
  if (kind === 'placed') lines.push(fill(order.paymentMethod === 'cod' ? t.pay_cod : t.pay_transfer, v));
  if (kind === 'shipped' && order.trackingNo) lines.push(fill(t.tracking, { no: order.trackingNo }));
  if (kind === 'cancelled' && order.refundAmount) lines.push(fill(t.refund, { amount: kip(order.refundAmount) }));
  const withItems = kind === 'placed';
  // Extra rows under the items: discount and shipping, when there are any.
  const extras = [
    ...(order.discount ? [{ label: t.discount, value: '−' + kip(order.discount) }] : []),
    ...(order.shippingCost ? [{ label: t.shipping, value: kip(order.shippingCost) }] : []),
  ];
  const subject = fill(t.subject[kind], v);

  const text = [
    fill(t.hello, v), '', ...lines, '',
    ...(withItems ? [...order.items.map((i) => `${i.qty} × ${i.name}  ${kip(i.lineTotal)}`), ...extras.map((e) => `${e.label}: ${e.value}`), `${t.total}: ${kip(order.totalAmount)}`, ''] : []),
    `${t.open}: ${ctx.orderUrl}`,
    ...(kind === 'shipped' && ctx.courierTrackingUrl ? [`${t.track_courier}: ${ctx.courierTrackingUrl}`] : []),
    '', fill(t.footer, v),
  ].join('\n');

  const button = (href: string, label: string, primary = true) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;${primary ? 'background:#1d4ed8;color:#fff' : 'border:1px solid #cbd5e1;color:#0f172a'}">${esc(label)}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:'Noto Sans Lao','Noto Sans',Arial,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<p style="font-size:18px;font-weight:700;margin:0 0 16px">${esc(ctx.shopName)}</p>
<div style="background:#fff;border-radius:10px;padding:24px;border:1px solid #e2e8f0">
<p style="margin:0 0 12px">${esc(fill(t.hello, v))}</p>
${lines.map((l) => `<p style="margin:0 0 10px;line-height:1.6">${esc(l)}</p>`).join('')}
${withItems ? `<table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px">${order.items.map((i) => `<tr><td style="padding:4px 0">${i.qty} × ${esc(i.name)}</td><td style="padding:4px 0;text-align:right">${kip(i.lineTotal)}</td></tr>`).join('')}${extras.map((e) => `<tr><td style="padding:4px 0;color:#475569">${esc(e.label)}</td><td style="padding:4px 0;text-align:right;color:#475569">${e.value}</td></tr>`).join('')}<tr><td style="padding:8px 0 0;border-top:1px solid #e2e8f0;font-weight:700">${esc(t.total)}</td><td style="padding:8px 0 0;border-top:1px solid #e2e8f0;text-align:right;font-weight:700">${kip(order.totalAmount)}</td></tr></table>` : ''}
<p style="margin:18px 0 0">${button(ctx.orderUrl, t.open)}${kind === 'shipped' && ctx.courierTrackingUrl ? ' ' + button(ctx.courierTrackingUrl, t.track_courier, false) : ''}</p>
</div>
<p style="font-size:12px;color:#64748b;margin:16px 0 0">${esc(fill(t.footer, v))}</p>
</div></body></html>`;
  return { subject, text, html };
}
