import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { pushRepository, type GuestOrderRef } from '../infrastructure/api/LiveRepository';

/**
 * hidden: the shop or this browser has no push. ios_install: iPhone/iPad outside the home-screen app
 * (Apple only allows notifications there). off / on: this phone's choice. denied: blocked in the browser.
 */
export type PushState = 'loading' | 'hidden' | 'ios_install' | 'off' | 'on' | 'denied';

const SW_URL = '/sw.js';

// The push key comes as URL-safe base64; the browser wants bytes.
function keyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/**
 * Phone notifications about bills: the signed-in customer's, or with `guest` the one bill
 * on the tracking page. Mount it only once that bill is known.
 */
export function usePushNotifications(guest?: () => GuestOrderRef | null) {
  const { locale } = useI18n();
  const state = ref<PushState>('loading');
  const busy = ref(false);
  let key: string | null = null;

  const send = (sub: PushSubscription) => {
    const { endpoint, keys } = sub.toJSON();
    return pushRepository.subscribe({
      endpoint: endpoint!,
      keys: { p256dh: keys!.p256dh!, auth: keys!.auth! },
      lang: locale.value,
      ...(guest?.() ?? {}),
    });
  };

  onMounted(async () => {
    try {
      key = await pushRepository.getKey();
      if (!key) return void (state.value = 'hidden');
      if (!supported()) return void (state.value = isIos() ? 'ios_install' : 'hidden');
      if (Notification.permission === 'denied') return void (state.value = 'denied');
      const registration = await navigator.serviceWorker.register(SW_URL);
      const existing = await registration.pushManager.getSubscription();
      state.value = existing && Notification.permission === 'granted' ? 'on' : 'off';
      // Already on for this phone: link this account or bill to it as well.
      if (existing && state.value === 'on') void send(existing).catch(() => {});
    } catch {
      state.value = 'hidden';
    }
  });

  /** Asks the browser, then subscribes. Throws when it could not be turned on. */
  const enable = async () => {
    if (!key) return;
    busy.value = true;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        state.value = permission === 'denied' ? 'denied' : 'off';
        return;
      }
      await navigator.serviceWorker.register(SW_URL);
      const registration = await navigator.serviceWorker.ready;
      const sub = (await registration.pushManager.getSubscription())
        ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      await send(sub);
      state.value = 'on';
    } finally {
      busy.value = false;
    }
  };

  const disable = async () => {
    busy.value = true;
    try {
      const registration = await navigator.serviceWorker.getRegistration(SW_URL);
      const sub = await registration?.pushManager.getSubscription();
      if (sub) {
        await pushRepository.unsubscribe(sub.endpoint).catch(() => {});
        await sub.unsubscribe();
      }
      state.value = 'off';
    } finally {
      busy.value = false;
    }
  };

  return { state, busy, enable, disable };
}
