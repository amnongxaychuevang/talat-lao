// Service worker: shows order notifications (Web Push), opens the bill when one is tapped, and keeps
// the installed app usable on a bad connection. Pages and the API always come fresh from the server;
// only build files (hashed names, never change) and icons are cached, plus an offline page shown
// when a page cannot load at all. Prices, stock and orders are never served from the cache.

const CACHE = 'talatlao-v1';
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/icon-192.png', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Pages: network first; with no network at all, the offline page.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()));
    return;
  }

  // Build files and icons: cache first (their content never changes under the same name).
  if (url.pathname.startsWith('/_nuxt/') || /.(png|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
      }
      return res;
    })());
  }
});

// The server sends { title, body, url, tag }, already in the customer's language.
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(self.registration.showNotification(message.title || 'ຕະຫຼາດລາວ', {
    body: message.body || '',
    tag: message.tag,
    renotify: !!message.tag,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: message.url || '/' },
  }));
});

// Tapping a notification brings an open shop tab to that page, or opens one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).origin === self.location.origin);
    if (tab) {
      await tab.navigate(url).catch(() => null);
      return tab.focus();
    }
    return self.clients.openWindow(url);
  })());
});
