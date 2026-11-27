import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { InfoPageLink, ShopProfile } from '../domain/models/Settings';
import { useLocalized } from './useLocalized';
import { useMediaUrl } from './useMediaUrl';

/** Published information pages for the footer (loaded by plugins/shop-profile.ts). */
export const useInfoPageLinks = () => useState<InfoPageLink[]>('info-page-links', () => []);

/** The shop's profile as loaded by plugins/shop-profile.ts (null until saved once, or when the API is down). */
export const useShopProfile = () => useState<ShopProfile | null>('shop-profile', () => null);

/** The shop's name, tagline, logo and contact in the visitor's language; the built-in brand when unset. */
export function useShop() {
  const profile = useShopProfile();
  const { t } = useI18n();
  const { pick } = useLocalized();
  const media = useMediaUrl();
  const text = (lo?: string | null, en?: string | null) => (lo?.trim() ? pick(lo, en) : en?.trim() || '');
  return {
    profile,
    name: computed(() => text(profile.value?.name, profile.value?.nameEn) || t('layout.brand')),
    tagline: computed(() => text(profile.value?.tagline, profile.value?.taglineEn)),
    address: computed(() => text(profile.value?.address, profile.value?.addressEn)),
    openingHours: computed(() => text(profile.value?.openingHours, profile.value?.openingHoursEn)),
    logo: computed(() => media(profile.value?.logoUrl)),
  };
}
