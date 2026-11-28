import { onBeforeUnmount, onMounted, ref } from 'vue';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import type { ActivityItem } from '../domain/models/Order';
import { useLiveOrders } from './useLiveOrders';

export type AlertKind = 'order' | 'slip' | 'pack';

export interface OrderAlert extends ActivityItem {
  id: string;
  kind: AlertKind;
}

// The live stream rings at once; this slow check only covers a stream that is down.
const POLL_MS = 60_000;
const SHOW_MS = 12_000;
const SOUND_KEY = 'alert_sound';

/** Fired on window when alerts arrive, so open lists can reload themselves. */
export const ACTIVITY_EVENT = 'shop:activity';

/** Fired on window when other back-office data changed; `detail` is the area (e.g. 'expense'). */
export const WORK_EVENT = 'shop:work';

/** Fired on window when any back-office action changes badge counts (e.g. error resolved, shop approved). */
export const BADGES_EVENT = 'shop:badges';

export function refreshBadges() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BADGES_EVENT));
  }
}

export function onBadgesRefresh(reload: () => void) {
  onMounted(() => window.addEventListener(BADGES_EVENT, reload));
  onBeforeUnmount(() => window.removeEventListener(BADGES_EVENT, reload));
}

/**
 * Reload a page's data when someone else changes one of its areas (the audit entity names:
 * 'stock_import', 'stock_adjustment', 'expense', 'cash_adjustment', 'product', 'category', 'coupon',
 * 'customer', 'customer_price', 'staff', 'shipping_rate', …). Several changes in a row reload once.
 */
export function onLiveWork(areas: string[], reload: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const handler = (e: Event) => {
    if (!areas.includes((e as CustomEvent<string>).detail)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(reload, 400);
  };
  onMounted(() => window.addEventListener(WORK_EVENT, handler));
  onBeforeUnmount(() => {
    window.removeEventListener(WORK_EVENT, handler);
    if (timer) clearTimeout(timer);
  });
}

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
 * Back office alerts: when the live stream says a bill changed (or every minute as a fallback),
 * asks the server what is new (online orders and slips for sales staff, bills to pack for the
 * pack team), shows a toast, rings, and raises a desktop notification while the tab is in the background.
 * Any other change (another staff member moved a bill) still reloads the open lists, silently.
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

  const reloadLists = () => {
    onActivity();
    window.dispatchEvent(new Event(ACTIVITY_EVENT));
  };

  /** True when something new was announced (the lists are then reloaded too). */
  const poll = async () => {
    try {
      const res = await orderRepository.getActivity(since);
      const first = since === undefined;
      since = res.now;
      if (first) return false; // what happened before the page opened is already on screen
      const fresh: OrderAlert[] = [
        ...res.newOrders.map((o) => ({ ...o, kind: 'order' as const, id: `order-${o.orderId}-${o.at}` })),
        ...res.newSlips.map((o) => ({ ...o, kind: 'slip' as const, id: `slip-${o.orderId}-${o.at}` })),
        ...res.toPack.map((o) => ({ ...o, kind: 'pack' as const, id: `pack-${o.orderId}-${o.at}` })),
      ].filter((a) => !alerts.value.some((x) => x.id === a.id));
      if (!fresh.length) return false;

      alerts.value = [...fresh, ...alerts.value].slice(0, 5);
      if (soundOn.value) chime(fresh[0]!.kind);
      fresh.forEach(notifyDesktop);
      fresh.forEach((a) => setTimeout(() => dismiss(a.id), SHOW_MS));
      reloadLists();
      return true;
    } catch {
      // Offline for a moment: try again on the next tick.
      return false;
    }
  };

  useLiveOrders(async () => {
    if (!(await poll())) reloadLists();
  }, undefined, (area) => {
    // Sidebar counts (pending stock bills, expenses, low stock) and the open page.
    onActivity();
    window.dispatchEvent(new CustomEvent(WORK_EVENT, { detail: area }));
  });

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
