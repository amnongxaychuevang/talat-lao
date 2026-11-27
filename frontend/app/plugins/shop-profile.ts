import { settingsRepository } from '../infrastructure/api/SettingsRepository';
import { useInfoPageLinks, useShopProfile } from '../composables/useShop';

// The shop's name and logo are on every page (and in the tab title), the information pages in the
// footer: load them once, before the first render, so nothing flashes. A failure keeps the defaults.
export default defineNuxtPlugin({
  name: 'shop-profile',
  async setup() {
    const profile = useShopProfile();
    const pages = useInfoPageLinks();
    if (profile.value) return; // already loaded on the server
    const [p, links] = await Promise.allSettled([settingsRepository.getShop(), settingsRepository.getPageLinks()]);
    profile.value = p.status === 'fulfilled' ? p.value : null;
    pages.value = links.status === 'fulfilled' ? links.value : [];
  },
});
