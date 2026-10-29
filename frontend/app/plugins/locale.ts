import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '../composables/useLocaleChoice';

// Lao unless the visitor picked another language here. The browser's own language is
// not used: most phones in Laos run in English, and the shop should still open in Lao.
export default defineNuxtPlugin({
  name: 'locale-choice',
  dependsOn: ['i18n:plugin'],
  async setup(nuxtApp) {
    const saved = useCookie<string | null>(LOCALE_COOKIE, { maxAge: LOCALE_COOKIE_MAX_AGE }).value;
    const i18n = nuxtApp.$i18n as { locale: { value: string }; availableLocales: string[]; setLocale: (code: string) => Promise<void> };
    if (saved && saved !== i18n.locale.value && i18n.availableLocales.includes(saved)) await i18n.setLocale(saved);
  },
});
