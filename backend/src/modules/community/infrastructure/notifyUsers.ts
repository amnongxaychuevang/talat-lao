import pushSubscriptionRepository from '../../../infrastructure/repositories/PushSubscriptionRepository';
import { sendPush, type PushMessage } from '../../../infrastructure/push/WebPush';
import { noticeLang, type NoticeLang } from '../../../domain/orderNotices';

/**
 * Push one message to every device of these accounts, each in the language that device chose.
 * Best effort: a failed device is skipped; devices the browser dropped are forgotten.
 */
export async function pushToUsers(userIds: number[], build: (lang: NoticeLang) => Omit<PushMessage, 'url' | 'tag'>, extra: { url: string; tag: string }) {
  const gone: number[] = [];
  let sent = 0;
  for (const userId of [...new Set(userIds)]) {
    for (const sub of await pushSubscriptionRepository.forUser(userId)) {
      try {
        const result = await sendPush(sub, { ...build(noticeLang(sub.lang)), ...extra });
        if (result === 'gone') gone.push(sub.id);
        else sent += 1;
      } catch (err) {
        console.error('Push to one device failed:', err);
      }
    }
  }
  if (gone.length) await pushSubscriptionRepository.removeIds(gone);
  return sent;
}
