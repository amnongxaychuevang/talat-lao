import stockAlertRepository from '../repositories/StockAlertRepository';
import pushSubscriptionRepository from '../repositories/PushSubscriptionRepository';
import shopProfileRepository from '../repositories/ShopProfileRepository';
import userRepository from '../repositories/UserRepository';
import { dueAlerts, backInStockText } from '../../domain/stockAlerts';
import { noticeLang } from '../../domain/orderNotices';
import { isEmailEnabled, sendEmail, shopUrl } from '../email/EmailSender';
import { sendPush } from '../push/WebPush';

const EVERY_MS = 10 * 60 * 1000;

/** One pass: everyone waiting for a product that has stock again is told once (e-mail and/or push). */
export async function sendStockAlertsOnce() {
  const due = dueAlerts(await stockAlertRepository.open());
  if (!due.length) return 0;
  const profile = await shopProfileRepository.get();
  const done: number[] = [];
  for (const alert of due) {
    const lang = noticeLang(alert.lang);
    const p = alert.product;
    const name = [lang === 'en' ? p.nameEn || p.name : p.name, lang === 'en' ? p.colorEn || p.color : p.color, p.size].filter(Boolean).join(' · ');
    const shopName = (lang === 'en' ? profile.nameEn || profile.name : profile.name || profile.nameEn) || (lang === 'en' ? 'TalatLao' : 'ຕະຫຼາດລາວ');
    const url = `${shopUrl()}/product/${p.productId}`;
    const text = backInStockText(lang, name, shopName, url);
    try {
      const email = alert.email || (alert.userId ? (await userRepository.findById(alert.userId))?.email : null);
      if (email && isEmailEnabled()) await sendEmail(email, text.mail, shopName);
      if (alert.userId) {
        for (const sub of await pushSubscriptionRepository.forUser(alert.userId)) {
          await sendPush(sub, { ...text.push, url: `/product/${p.productId}`, tag: `stock-${p.productId}` }).catch(() => undefined);
        }
      }
      done.push(alert.alertId);
    } catch (err) {
      console.error('Back-in-stock notice failed:', err);
    }
  }
  if (done.length) await stockAlertRepository.markNotified(done);
  return done.length;
}

export function startStockAlertJob() {
  const run = () => sendStockAlertsOnce().catch((err) => console.error('Stock alert check failed:', err));
  setTimeout(run, 45_000).unref();
  setInterval(run, EVERY_MS).unref();
}
