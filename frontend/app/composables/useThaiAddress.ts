import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import type { District, Province, SubDistrict } from '../domain/models/Catalog';

export interface ThaiAddressValue {
  province: string;
  district: string;
  subDistrict: string;
  zipcode: string;
}

// Province list is the same for everyone; load it once per app.
let provinceCache: Promise<Province[]> | null = null;

/**
 * Province → district → sub-district dropdowns backed by the server lists.
 * The chosen names (Thai) and the zipcode are written into `value`.
 */
export function useThaiAddress(value: ThaiAddressValue) {
  const { locale } = useI18n();
  const provinces = ref<Province[]>([]);
  const districts = ref<District[]>([]);
  const subDistricts = ref<SubDistrict[]>([]);
  const selected = reactive({ provinceId: 0, districtId: 0, subDistrictId: 0 });

  const label = (row: { nameTh: string; nameEn: string }) => (locale.value === 'th' ? row.nameTh : `${row.nameTh} (${row.nameEn})`);

  const load = async () => {
    provinceCache ??= catalogRepository.getProvinces().catch((err) => {
      provinceCache = null;
      throw err;
    });
    provinces.value = await provinceCache;
    // Re-select a saved address (e.g. a customer's profile) by its names.
    const p = provinces.value.find((x) => x.nameTh === value.province);
    if (!p) return;
    selected.provinceId = p.provinceId;
    districts.value = await catalogRepository.getDistricts(p.provinceId);
    const d = districts.value.find((x) => x.nameTh === value.district);
    if (!d) return;
    selected.districtId = d.districtId;
    subDistricts.value = await catalogRepository.getSubDistricts(d.districtId);
    const s = subDistricts.value.find((x) => x.nameTh === value.subDistrict);
    if (s) selected.subDistrictId = s.subDistrictId;
  };

  const pickProvince = async (provinceId: number) => {
    selected.provinceId = provinceId;
    selected.districtId = 0;
    selected.subDistrictId = 0;
    Object.assign(value, { province: provinces.value.find((p) => p.provinceId === provinceId)?.nameTh ?? '', district: '', subDistrict: '', zipcode: '' });
    districts.value = provinceId ? await catalogRepository.getDistricts(provinceId) : [];
    subDistricts.value = [];
  };

  const pickDistrict = async (districtId: number) => {
    selected.districtId = districtId;
    selected.subDistrictId = 0;
    Object.assign(value, { district: districts.value.find((d) => d.districtId === districtId)?.nameTh ?? '', subDistrict: '', zipcode: '' });
    subDistricts.value = districtId ? await catalogRepository.getSubDistricts(districtId) : [];
  };

  const pickSubDistrict = (subDistrictId: number) => {
    selected.subDistrictId = subDistrictId;
    const s = subDistricts.value.find((x) => x.subDistrictId === subDistrictId);
    Object.assign(value, { subDistrict: s?.nameTh ?? '', zipcode: s?.zipcode ?? '' });
  };

  const complete = computed(() => !!value.province && !!value.district);

  watch(() => value.province, (name) => {
    if (!name) Object.assign(selected, { provinceId: 0, districtId: 0, subDistrictId: 0 });
  });

  return { provinces, districts, subDistricts, selected, label, load, pickProvince, pickDistrict, pickSubDistrict, complete };
}
