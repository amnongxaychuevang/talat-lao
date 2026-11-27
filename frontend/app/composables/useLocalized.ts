import { useI18n } from 'vue-i18n';

/**
 * Shop text typed by the shop in two languages (category and product names, descriptions):
 * the English one when the shop is shown in English and it was filled in, otherwise the Lao one.
 */
export function useLocalized() {
  const { locale } = useI18n();
  const pick = (lo: string, en?: string | null) => (locale.value === 'en' && en?.trim() ? en : lo);
  return { pick };
}
