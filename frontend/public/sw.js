// Service worker: shows order notifications (Web Push) and opens the bill when one is tapped.
// No offline caching: the shop always loads fresh from the server.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// The server sends { title, body, url, tag }, already in the customer's language.
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(self.registration.showNotification(message.title || 'ຂາຍດີ', {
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
