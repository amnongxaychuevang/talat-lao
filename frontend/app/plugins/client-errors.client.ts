// Page crashes in visitors' browsers go to the shop's error log (Users → Error log).
// Only real code errors: failed API calls the page already shows, lost connections and browser
// noise are left out. At most 10 different errors per page load, each sent once.
const IGNORE = [/ResizeObserver loop/i, /Failed to fetch/i, /NetworkError/i, /Load failed/i, /AbortError/i, /aborted/i];
const MAX_PER_LOAD = 10;

export default defineNuxtPlugin((nuxtApp) => {
  const endpoint = `${useRuntimeConfig().public.apiBaseUrl}/client-errors`;
  const sent = new Set<string>();

  const report = (err: unknown) => {
    try {
      // An API answer the page handles (4xx) is not a crash.
      const status = (err as { statusCode?: number; status?: number } | null)?.statusCode ?? (err as { status?: number } | null)?.status;
      if (typeof status === 'number' && status < 500) return;
      const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : (JSON.stringify(err) ?? 'Unknown error').slice(0, 300));
      const message = e.message || 'Unknown error';
      if (IGNORE.some((r) => r.test(message))) return;
      const key = `${message}|${e.stack?.split('\n')[1] ?? ''}`;
      if (sent.has(key) || sent.size >= MAX_PER_LOAD) return;
      sent.add(key);
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message.slice(0, 1000), stack: e.stack?.slice(0, 8000), path: window.location.pathname }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Reporting must never break the page.
    }
  };

  nuxtApp.hook('vue:error', (err) => report(err));
  nuxtApp.hook('app:error', (err) => report(err));
  window.addEventListener('error', (ev) => report(ev.error ?? ev.message));
  window.addEventListener('unhandledrejection', (ev) => report(ev.reason));
});
