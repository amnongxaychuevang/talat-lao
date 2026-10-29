import { onBeforeUnmount, onMounted, ref } from 'vue';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import type { ActivityItem } from '../domain/models/Order';

export type AlertKind = 'order' | 'slip' | 'pack';

export interface OrderAlert extends ActivityItem {
  id: string;
  kind: AlertKind;
}

const POLL_MS = 15_000;
const SHOW_MS = 12_000;
const SOUND_KEY = 'alert_sound';

/** Fired on window when alerts arrive, so open lists can reload themselves. */
export const ACTIVITY_EVENT = 'shop:activity';

/** Reload a page's data whenever new orders, slips or bills to pack arrive. */
export function onOrderActivity(reload: () => void) {
  onMounted(() => window.addEventListener(ACTIVITY_EVENT, reload));
  onBeforeUnmount(() => window.removeEventListener(ACTIVITY_EVENT, reload));
}

// Browsers only let a page play sound after the person has clicked something,
// so the audio is unlocked on the first click anywhere.
let audio: AudioContext | null = null;
const unlockAudio = () => {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    // No Web Audio: alerts still show, silently.
  }
};

/** A short two-note chime; a slip rings a little higher than an order. */
function chime(kind: AlertKind) {
  if (!audio || audio.state !== 'running') return;
  const base = kind === 'slip' ? 880 : kind === 'pack' ? 523 : 659;
  [0, 0.16].forEach((offset, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.type = 'sine';
    osc.frequency.value = base * (i ? 1.5 : 1);
    const t = audio!.currentTime + offset;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  });
}

/**
 * Back office alerts: asks the server every 15 s what is new (online orders and
 * slips for sales staff, bills to pack for the pack team), shows a toast, rings,
 * and raises a desktop notification while the tab is in the background.
 */
export function useOrderAlerts(onActivity: () => void, describe: (alert: OrderAlert) => { title: string; body: string }) {
  const alerts = ref<OrderAlert[]>([]);
  const soundOn = ref(true);
  let since: string | undefined;
  let timer: ReturnType<typeof setInterval> | null = null;

  const dismiss = (id: string) => { alerts.value = alerts.value.filter((a) => a.id !== id); };

  const notifyDesktop = (alert: OrderAlert) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
    const { title, body } = describe(alert);
    try {
      new Notification(title, { body, tag: alert.id });
    } catch {
      // Some browsers only allow notifications from a service worker.
    }
  };

  const poll = async () => {
    try {
      const res = await orderRepository.getActivity(since);
      const first = since === undefined;
      since = res.now;
      if (first) return; // what happened before the page opened is already on screen
      const fresh: OrderAlert[] = [
        ...res.newOrders.map((o) => ({ ...o, kind: 'order' as const, id: `order-${o.orderId}-${o.at}` })),
        ...res.newSlips.map((o) => ({ ...o, kind: 'slip' as const, id: `slip-${o.orderId}-${o.at}` })),
        ...res.toPack.map((o) => ({ ...o, kind: 'pack' as const, id: `pack-${o.orderId}-${o.at}` })),
      ].filter((a) => !alerts.value.some((x) => x.id === a.id));
      if (!fresh.length) return;

      alerts.value = [...fresh, ...alerts.value].slice(0, 5);
      if (soundOn.value) chime(fresh[0]!.kind);
      fresh.forEach(notifyDesktop);
      fresh.forEach((a) => setTimeout(() => dismiss(a.id), SHOW_MS));
      onActivity();
      window.dispatchEvent(new Event(ACTIVITY_EVENT));
    } catch {
      // Offline for a moment: try again on the next tick.
    }
  };

  const toggleSound = () => {
    soundOn.value = !soundOn.value;
    try {
      localStorage.setItem(SOUND_KEY, soundOn.value ? 'on' : 'off');
    } catch {
      // Storage blocked: the choice lasts for this visit.
    }
    if (soundOn.value) {
      unlockAudio();
      // Ask once for desktop notifications, from this click.
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission();
      setTimeout(() => chime('order'), 50);
    }
  };

  onMounted(() => {
    try {
      soundOn.value = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      // Storage blocked: sound stays on.
    }
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    void poll();
    timer = setInterval(poll, POLL_MS);
  });
  onBeforeUnmount(() => {
    if (timer) clearInterval(timer);
    document.removeEventListener('pointerdown', unlockAudio);
  });

  return { alerts, soundOn, toggleSound, dismiss };
}
