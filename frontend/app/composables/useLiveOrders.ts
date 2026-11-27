import { onBeforeUnmount, onMounted, watch, type WatchStopHandle } from 'vue';
import { liveRepository, type GuestOrderRef } from '../infrastructure/api/LiveRepository';

// Several changes in a row (e.g. stock and status) reload once.
const QUIET_MS = 400;

/**
 * Keeps a page's bills live: `reload` runs shortly after a bill this viewer may see changes,
 * and when a dropped connection comes back. Without `guest` the signed-in account is followed;
 * with it (tracking page) that one bill, and a null from it pauses the stream.
 */
export function useLiveOrders(reload: () => void, guest?: () => GuestOrderRef | null, onWork?: (area: string) => void) {
  let close: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopWatch: WatchStopHandle | null = null;

  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(reload, QUIET_MS);
  };
  const open = (ref: GuestOrderRef | null) => {
    close?.();
    close = null;
    if (guest && !ref) return;
    close = liveRepository.openOrderStream(ref, { onOrder: schedule, onReconnect: schedule, onWork });
  };

  onMounted(() => {
    if (!guest) return open(null);
    stopWatch = watch(() => {
      const g = guest();
      return g ? `${g.orderNo}\n${g.phone}` : '';
    }, () => open(guest()), { immediate: true });
  });
  onBeforeUnmount(() => {
    stopWatch?.();
    close?.();
    if (timer) clearTimeout(timer);
  });
}
