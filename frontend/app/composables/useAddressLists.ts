import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import type { Province } from '../domain/models/Catalog';
import type { AddressModel } from '../domain/models/Address';

// The whole Lao list is small (18 provinces, 148 districts): load it once per app.
let provinceCache: Promise<Province[]> | null = null;

/**
 * Province → district dropdowns; the village is typed in.
 * The chosen names (Lao) are written into `value`, as on the parcel label.
 */
export function useAddressLists(value: AddressModel) {
  const { locale } = useI18n();
  const provinces = ref<Province[]>([]);

  const label = (row: { nameLo: string; nameEn: string }) => (locale.value === 'en' ? `${row.nameEn} (${row.nameLo})` : row.nameLo);

  const province = computed(() => provinces.value.find((p) => p.nameLo === value.province));
  const districts = computed(() => province.value?.districts ?? []);

  const load = async () => {
    provinceCache ??= catalogRepository.getProvinces().catch((err) => {
      provinceCache = null;
      throw err;
    });
    provinces.value = await provinceCache;
  };

  const pickProvince = (name: string) => {
    if (name === value.province) return;
    Object.assign(value, { province: name, district: '' });
  };

  return { provinces, districts, label, load, pickProvince };
}
