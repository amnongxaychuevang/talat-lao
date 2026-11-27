import { useI18n } from 'vue-i18n';

interface Named { name: string; nameEn?: string | null; color?: string | null; colorEn?: string | null; size?: string | null }

/** "ເສື້ອ · ດຳ · M" or, in English, "T-shirt · Black · M" where the shop has the English names. */
export function useProductLabel() {
  const { locale } = useI18n();
  return (p: Named, { withOptions = true } = {}) => {
    const en = locale.value === 'en';
    const name = (en && p.nameEn?.trim()) || p.name;
    if (!withOptions) return name;
    return [name, (en && p.colorEn) || p.color, p.size].filter(Boolean).join(' · ');
  };
}
