import type { NoticeLang } from './orderNotices';

// Customers and shops talking in public: following a shop, questions on a product, and the one
// invitation to review a delivered bill.

export const QUESTION_MIN = 5;
export const QUESTION_MAX = 500;
export const ANSWER_MAX = 1000;
/** Questions one account may ask in 24 hours (all shops together): enough to shop, too few to spam. */
export const QUESTIONS_PER_DAY = 10;

/** Who sees a question: everyone once answered; before that only the person who asked. Hidden = nobody. */
export const questionVisible = (q: { userId: number; answer: string | null; hiddenAt: Date | null }, viewerId: number | null | undefined) =>
  !q.hiddenAt && (!!q.answer || (!!viewerId && q.userId === viewerId));

// The invitation goes once the parcel has had time to arrive, and not for old bills.
export const REVIEW_INVITE_AFTER_DAYS = 3;
export const REVIEW_INVITE_MAX_DAYS = 30;

export function reviewInviteDue(o: { status: string; shippedAt: Date | null; reviewInvitedAt: Date | null; customerId: number | null }, now = new Date()) {
  if (o.status !== 'shipped' || !o.shippedAt || o.reviewInvitedAt || !o.customerId) return false;
  const age = now.getTime() - o.shippedAt.getTime();
  return age >= REVIEW_INVITE_AFTER_DAYS * 86_400_000 && age <= REVIEW_INVITE_MAX_DAYS * 86_400_000;
}

const TEXT = {
  lo: {
    live: { title: '{shop} ກຳລັງ Live', body: '{title} — ເຂົ້າມາເບິ່ງ ແລະ ພິມ CF ສັ່ງຊື້ໄດ້ເລີຍ' },
    answered: { title: 'ຮ້ານຕອບຄຳຖາມຂອງທ່ານແລ້ວ', body: '{product}: {answer}' },
    invite: { title: 'ໄດ້ຮັບສິນຄ້າແລ້ວບໍ?', body: 'ໃຫ້ຄະແນນສິນຄ້າຈາກ {shop} (ບິນ {orderNo}) ເພື່ອຊ່ວຍຜູ້ຊື້ຄົນອື່ນ', open: 'ໃຫ້ຄະແນນ' },
  },
  en: {
    live: { title: '{shop} is live', body: '{title} — come and watch, type CF to order' },
    answered: { title: 'The shop answered your question', body: '{product}: {answer}' },
    invite: { title: 'Did your order arrive?', body: 'Rate what you bought from {shop} (bill {orderNo}) to help other shoppers', open: 'Rate it' },
  },
} as const;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const liveStartedText = (lang: NoticeLang, shop: string, title: string) => ({
  title: fill(TEXT[lang].live.title, { shop }),
  body: fill(TEXT[lang].live.body, { title: clip(title, 80) }),
});

export const questionAnsweredText = (lang: NoticeLang, product: string, answer: string) => ({
  title: TEXT[lang].answered.title,
  body: fill(TEXT[lang].answered.body, { product: clip(product, 40), answer: clip(answer, 100) }),
});

export function reviewInviteText(lang: NoticeLang, shop: string, orderNo: string, url: string) {
  const t = TEXT[lang].invite;
  const body = fill(t.body, { shop, orderNo });
  return {
    push: { title: t.title, body },
    mail: {
      subject: t.title,
      text: `${body}\n\n${url}`,
      html: `<div style="font-family:'Noto Sans Lao','Noto Sans',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px 16px;color:#0f172a">
<p style="font-weight:700;font-size:18px">${esc(t.title)}</p><p style="line-height:1.6">${esc(body)}</p>
<p><a href="${esc(url)}" style="display:inline-block;padding:10px 18px;border-radius:6px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:600">${esc(t.open)}</a></p></div>`,
    },
  };
}
