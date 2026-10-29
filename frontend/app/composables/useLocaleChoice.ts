import { useI18n } from 'vue-i18n';

export const LOCALE_COOKIE = 'lang';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Switches the language and remembers it for the next visit (see plugins/locale.ts). */
export function useLocaleChoice() {
  const { locale, setLocale } = useI18n();
  const cookie = useCookie<string | null>(LOCALE_COOKIE, { maxAge: LOCALE_COOKIE_MAX_AGE });

  const choose = async (code: string) => {
    await setLocale(code as never);
    cookie.value = code;
  };

  return { locale, choose };
}
