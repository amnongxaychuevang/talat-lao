import type { NoticeLang } from './orderNotices';

// A cart left alone this long gets one reminder (again only after the customer changes it).
export const CART_REMINDER_HOURS = 24;
// Older than this it is not worth a reminder any more.
export const CART_REMINDER_MAX_DAYS = 7;

export function cartReminderDue(c: { itemCount: number; updatedAt: Date; remindedAt: Date | null }, now = new Date()) {
  const age = now.getTime() - c.updatedAt.getTime();
  return c.itemCount > 0
    && age >= CART_REMINDER_HOURS * 3_600_000
    && age <= CART_REMINDER_MAX_DAYS * 86_400_000
    && (!c.remindedAt || c.remindedAt < c.updatedAt);
}

const TEXT = {
  lo: { title: 'ທ່ານຍັງມີສິນຄ້າໃນກະຕ່າ', body: 'ມີ {count} ລາຍການລໍຖ້າທ່ານຢູ່ {shop}. ສັ່ງກ່ອນສິນຄ້າໝົດ:', open: 'ໄປທີ່ກະຕ່າ' },
  en: { title: 'You left something in your cart', body: '{count} item(s) are waiting for you at {shop}. Order before they sell out:', open: 'Go to my cart' },
} as const;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** The reminder in the customer's language: push and e-mail (item names escaped). */
export function cartReminderText(lang: NoticeLang, shop: string, names: string[], url: string) {
  const t = TEXT[lang];
  const body = t.body.replace('{count}', String(names.length)).replace('{shop}', shop);
  const list = names.slice(0, 5);
  return {
    push: { title: t.title, body: list.join(', ') },
    mail: {
      subject: t.title,
      text: `${body}\n${list.map((n) => `• ${n}`).join('\n')}\n\n${url}`,
      html: `<div style="font-family:'Noto Sans Lao','Noto Sans',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px 16px;color:#0f172a">
<p style="font-weight:700;font-size:18px">${esc(shop)}</p><p style="line-height:1.6">${esc(body)}</p>
<ul>${list.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<p><a href="${esc(url)}" style="display:inline-block;padding:10px 18px;border-radius:6px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:600">${esc(t.open)}</a></p></div>`,
    },
  };
}
