import { apiBaseUrl, silentRefresh, useApiClient } from './apiClient';
import { API_ENDPOINTS, withQuery } from './endpoints';
import type { ApiResponse } from './types';

/** A guest follows one bill, proved by its number and phone; otherwise the signed-in account is used. */
export interface GuestOrderRef {
  orderNo: string;
  phone: string;
}

export interface OrderStreamHandlers {
  /** A bill this viewer may see changed: reload it. */
  onOrder: (orderId: number) => void;
  /** Connected again after a drop: events may have been missed, reload everything shown. */
  onReconnect: () => void;
  /** Back office only: other data changed (stock bills, expenses, products…), by area name. */
  onWork?: (area: string) => void;
}

const FIRST_RETRY_MS = 2_000;
const MAX_RETRY_MS = 30_000;

// Live order updates from the server's event stream. Read with fetch, not EventSource,
// so the login token goes in a header (never in the URL) and is refreshed like any other call.
export const liveRepository = {
  /** Opens the stream and keeps it open (reconnecting) until the returned function is called. */
  openOrderStream(guest: GuestOrderRef | null, handlers: OrderStreamHandlers) {
    const url = apiBaseUrl() + (guest ? withQuery(API_ENDPOINTS.live.track, { ...guest }) : API_ENDPOINTS.live.stream);
    let stopped = false;
    let opened = false;
    let controller: AbortController | null = null;
    let retryMs = FIRST_RETRY_MS;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const retry = () => {
      if (stopped) return;
      timer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };

    async function connect(freshToken?: string): Promise<void> {
      if (stopped) return;
      controller = new AbortController();
      try {
        const headers: Record<string, string> = { Accept: 'text/event-stream' };
        // Read on every connect: other calls may have refreshed the token meanwhile.
        const token = freshToken ?? useCookie<string | null>('auth_token').value;
        const shopId = useCookie<string | null>('active_shop_id').value;
        if (!guest && token) headers.Authorization = `Bearer ${token}`;
        if (!guest && shopId) headers['X-Shop-Id'] = String(shopId);
        const res = await fetch(url, { headers, signal: controller.signal, cache: 'no-store' });
        if (res.status === 401 && !guest && !freshToken) {
          // The 15-minute token ran out: refresh once, or stop if signed out.
          const refreshed = await silentRefresh();
          if (refreshed) return connect(refreshed);
          return;
        }
        if (res.status === 404 || res.status === 401 || res.status === 403) return; // nothing to follow
        if (!res.ok || !res.body) throw new Error(`Live stream: ${res.status}`);

        retryMs = FIRST_RETRY_MS;
        if (opened) handlers.onReconnect();
        opened = true;

        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          let end;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const lines = buffer.slice(0, end).split('\n');
            buffer = buffer.slice(end + 2);
            const data = lines.find((line) => line.startsWith('data:'));
            if (!data) continue; // heartbeat
            const event = lines.find((line) => line.startsWith('event:'))?.slice(6).trim();
            try {
              const payload = JSON.parse(data.slice(5));
              if (event === 'work') {
                if (typeof payload.area === 'string') handlers.onWork?.(payload.area);
              } else {
                const orderId = Number(payload.orderId);
                if (orderId) handlers.onOrder(orderId);
              }
            } catch {
              // A broken line: skip it.
            }
          }
        }
      } catch {
        // Offline or the server restarted: try again below.
      }
      retry();
    }

    void connect();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
    };
  },
};

type PushKeyResponse = ApiResponse<{ publicKey: string | null }>;

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  lang: string;
  orderNo?: string;
  phone?: string;
}

// Phone notifications (Web Push) for a customer's bills, or a guest's one bill.
export const pushRepository = {
  /** The shop's public push key; null when the shop has not set notifications up. */
  async getKey() {
    const res = await useApiClient()<PushKeyResponse>(API_ENDPOINTS.push.key);
    return res.data.publicKey;
  },

  async subscribe(input: PushSubscriptionInput) {
    await useApiClient()(API_ENDPOINTS.push.subscribe, { method: 'POST', body: input });
  },

  async unsubscribe(endpoint: string) {
    await useApiClient()(API_ENDPOINTS.push.unsubscribe, { method: 'POST', body: { endpoint } });
  },
};
