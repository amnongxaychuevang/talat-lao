import type { NoticeLang } from './orderNotices';

// "Tell me when it is back": who is waiting, and what they are told.

/** Open alerts for products that have stock again (each waiting person once). */
export const dueAlerts = <T extends { notifiedAt: Date | null; product: { stockQty: number; isActive: boolean } }>(alerts: T[]) =>
  alerts.filter((a) => !a.notifiedAt && a.product.isActive && a.product.stockQty > 0);

const TEXT = {
  lo: { subject: '{name} ມີເຄື່ອງແລ້ວ', body: 'ສິນຄ້າທີ່ທ່ານລໍຖ້າ {name} ກັບມາມີແລ້ວ. ສັ່ງກ່ອນມັນໝົດອີກ:', open: 'ເບິ່ງສິນຄ້າ', footer: 'ທ່ານໄດ້ຮັບອີເມວນີ້ເພາະກົດ "ແຈ້ງເຕືອນເມື່ອມີເຄື່ອງ" ທີ່ {shop}. ພວກເຮົາແຈ້ງພຽງເທື່ອດຽວ.' },
  en: { subject: '{name} is back in stock', body: 'The product you were waiting for, {name}, is back. Order before it runs out again:', open: 'View product', footer: 'You get this because you asked {shop} to tell you when it is back. We only tell you once.' },
} as const;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/** The notice in the waiting person's language: push title/body and the e-mail. */
export function backInStockText(lang: NoticeLang, productName: string, shopName: string, url: string) {
  const t = TEXT[lang];
  const v = { name: productName, shop: shopName };
  const subject = fill(t.subject, v);
  const body = fill(t.body, v);
  return {
    push: { title: subject, body: productName },
    mail: {
      subject,
      text: `${body}\n${url}\n\n${fill(t.footer, v)}`,
      html: `<div style="font-family:'Noto Sans Lao','Noto Sans',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px 16px;color:#0f172a">
<p style="font-weight:700;font-size:18px">${esc(shopName)}</p><p style="line-height:1.6">${esc(body)}</p>
<p><a href="${esc(url)}" style="display:inline-block;padding:10px 18px;border-radius:6px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:600">${esc(t.open)}</a></p>
<p style="font-size:12px;color:#64748b">${esc(fill(t.footer, v))}</p></div>`,
    },
  };
}
