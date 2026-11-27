import webpush from 'web-push';

// Web Push (the browser's own push service: Google, Mozilla, Apple). Needs a VAPID key pair in .env:
//   npx web-push generate-vapid-keys
// Without the keys push is off: the shop hides the "notify me" button and nothing is sent.

let configured: boolean | null = null;

export function pushPublicKey(): string | null {
  if (configured === null) {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
    configured = !!(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
    if (configured) webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:admin@localhost', VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);
  }
  return configured ? process.env.VAPID_PUBLIC_KEY! : null;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Page the notification opens. */
  url: string;
  /** Same tag replaces the older notification instead of stacking. */
  tag: string;
}

/** Sends one message. Resolves to 'gone' when the device unsubscribed, so its row can be dropped. */
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, message: PushMessage): Promise<'sent' | 'gone'> {
  if (!pushPublicKey()) return 'sent';
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(message), { TTL: 24 * 60 * 60 });
    return 'sent';
  } catch (err: any) {
    if (err?.statusCode === 404 || err?.statusCode === 410) return 'gone';
    throw err;
  }
}
