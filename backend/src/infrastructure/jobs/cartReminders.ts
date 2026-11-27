import cartRepository, { type CartLine } from '../repositories/CartRepository';
import productRepository from '../repositories/ProductRepository';
import pushSubscriptionRepository from '../repositories/PushSubscriptionRepository';
import shopProfileRepository from '../repositories/ShopProfileRepository';
import { CART_REMINDER_MAX_DAYS, cartReminderDue, cartReminderText } from '../../domain/cartReminder';
import { noticeLang } from '../../domain/orderNotices';
import { isEmailEnabled, sendEmail, shopUrl } from '../email/EmailSender';
import { sendPush } from '../push/WebPush';

const EVERY_MS = 30 * 60 * 1000;

/** One pass: each forgotten cart (still holding products on sale) gets one reminder. */
export async function sendCartRemindersOnce(now = new Date()) {
  const carts = await cartRepository.recent(new Date(now.getTime() - CART_REMINDER_MAX_DAYS * 86_400_000));
  let sent = 0;
  const profile = carts.length ? await shopProfileRepository.get() : null;
  for (const cart of carts) {
    const lines = (cart.items as CartLine[]) ?? [];
    if (!cart.user.isActive || !cartReminderDue({ itemCount: lines.length, updatedAt: cart.updatedAt, remindedAt: cart.remindedAt }, now)) continue;
    const lang = noticeLang(cart.lang);
    const names: string[] = [];
    for (const line of lines) {
      const p = await productRepository.findById(line.productId);
      if (p?.isActive && p.stockQty > 0) names.push((lang === 'en' ? p.nameEn || p.name : p.name) + (p.color ? ` · ${lang === 'en' ? p.colorEn || p.color : p.color}` : ''));
    }
    // Nothing left to buy: no reminder, but do not look at this cart again.
    if (names.length) {
      const shop = (lang === 'en' ? profile?.nameEn || profile?.name : profile?.name || profile?.nameEn) || (lang === 'en' ? 'TalatLao' : 'ຕະຫຼາດລາວ');
      const text = cartReminderText(lang, shop, names, `${shopUrl()}/checkout`);
      try {
        if (cart.user.email && isEmailEnabled()) await sendEmail(cart.user.email, text.mail, shop);
        for (const sub of await pushSubscriptionRepository.forUser(cart.userId)) {
          await sendPush(sub, { ...text.push, url: '/checkout', tag: 'cart-reminder' }).catch(() => undefined);
        }
        sent += 1;
      } catch (err) {
        console.error('Cart reminder failed:', err);
        continue;
      }
    }
    await cartRepository.markReminded(cart.userId);
  }
  return sent;
}

export function startCartReminderJob() {
  const run = () => sendCartRemindersOnce().catch((err) => console.error('Cart reminder check failed:', err));
  setTimeout(run, 60_000).unref();
  setInterval(run, EVERY_MS).unref();
}
