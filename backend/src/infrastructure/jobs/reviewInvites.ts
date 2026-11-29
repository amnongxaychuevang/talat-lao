import prisma from '../database/PrismaClient';
import { scheduleJob } from './jobRunner';
import { REVIEW_INVITE_AFTER_DAYS, REVIEW_INVITE_MAX_DAYS, reviewInviteDue, reviewInviteText } from '../../domain/community';
import { noticeLang } from '../../domain/orderNotices';
import { isEmailEnabled, sendEmail, shopUrl } from '../email/EmailSender';
import { pushToUsers } from '../../modules/community/infrastructure/notifyUsers';

const EVERY_MS = 6 * 60 * 60 * 1000;

/** One pass: each delivered bill of a signed-in customer gets one invitation to rate what they bought. */
export async function sendReviewInvitesOnce(now = new Date()) {
  const orders = await prisma.order.findMany({
    where: {
      status: 'shipped', reviewInvitedAt: null, customerId: { not: null },
      shippedAt: { lte: new Date(now.getTime() - REVIEW_INVITE_AFTER_DAYS * 86_400_000), gte: new Date(now.getTime() - REVIEW_INVITE_MAX_DAYS * 86_400_000) },
    },
    take: 200,
    select: {
      orderId: true, orderNo: true, status: true, shippedAt: true, reviewInvitedAt: true, customerId: true, noticeLang: true, contactEmail: true,
      shop: { select: { name: true, nameEn: true } },
      customer: { select: { isActive: true, email: true } },
      items: { select: { status: true, review: { select: { reviewId: true } } } },
    },
  });
  let sent = 0;
  for (const o of orders) {
    if (!reviewInviteDue(o, now)) continue;
    // Mark first: a crash halfway must never send the same invitation twice.
    await prisma.order.update({ where: { orderId: o.orderId }, data: { reviewInvitedAt: now } });
    // Closed accounts, or every line already rated: nothing to ask.
    if (!o.customer?.isActive || o.items.filter((i) => i.status === 'normal').every((i) => !!i.review)) continue;
    const url = `${shopUrl()}/account/orders`;
    const shopName = (lang: 'lo' | 'en') => (lang === 'en' && o.shop?.nameEn) || o.shop?.name || 'TalatLao';
    try {
      const mailLang = noticeLang(o.noticeLang);
      const email = o.customer.email || o.contactEmail;
      if (email && isEmailEnabled()) await sendEmail(email, reviewInviteText(mailLang, shopName(mailLang), o.orderNo, url).mail, shopName(mailLang));
      await pushToUsers([o.customerId!], (lang) => reviewInviteText(lang, shopName(lang), o.orderNo, url).push, { url: '/account/orders', tag: `review-${o.orderId}` });
      sent += 1;
    } catch (err) {
      console.error('Review invitation failed:', err);
    }
  }
  return sent;
}

export function startReviewInviteJob() {
  scheduleJob('review_invites', EVERY_MS, 120_000, sendReviewInvitesOnce);
}
