// Registers the service worker on every visit, so the installed app gets the offline page and
// cached build files (push notifications register the same worker when the user turns them on).
export default defineNuxtPlugin(() => {
  if (!('serviceWorker' in navigator) || import.meta.dev) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => null);
  });
});
