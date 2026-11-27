import { useShopProfile } from '../composables/useShop';

// Google Analytics 4 and the Meta Pixel, only when the shop filled in their ids (Settings → Shop profile).
// The back office is never measured.
export default defineNuxtPlugin({
  name: 'analytics',
  dependsOn: ['shop-profile'],
  setup() {
    const profile = useShopProfile();
    const ga4Id = profile.value?.ga4Id;
    const pixelId = profile.value?.metaPixelId;
    if (!ga4Id && !pixelId) return;
    const router = useRouter();
    const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };
    const inBackOffice = (path: string) => path.startsWith('/admin');

    if (ga4Id && /^G-[A-Z0-9]{4,15}$/.test(ga4Id)) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${ga4Id}`;
      document.head.appendChild(s);
      w.dataLayer = w.dataLayer || [];
      // eslint-disable-next-line prefer-rest-params
      w.gtag = function gtag() { (w.dataLayer as unknown[]).push(arguments); };
      (w.gtag as (...a: unknown[]) => void)('js', new Date());
      (w.gtag as (...a: unknown[]) => void)('config', ga4Id, { send_page_view: false });
    }
    if (pixelId && /^\d{6,20}$/.test(pixelId)) {
      const queue: unknown[][] = [];
      const fbq = (...args: unknown[]) => { queue.push(args); };
      Object.assign(fbq, { queue, loaded: true, version: '2.0', push: fbq });
      w.fbq = fbq;
      w._fbq = fbq;
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
      fbq('init', pixelId);
    }

    const pageView = (path: string) => {
      if (inBackOffice(path)) return;
      (w.gtag as ((...a: unknown[]) => void) | undefined)?.('event', 'page_view', { page_path: path, page_location: window.location.href });
      (w.fbq as ((...a: unknown[]) => void) | undefined)?.('track', 'PageView');
    };
    pageView(router.currentRoute.value.fullPath);
    router.afterEach((to, from) => { if (to.fullPath !== from.fullPath) pageView(to.fullPath); });
  },
});
