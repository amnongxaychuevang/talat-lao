<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <fieldset class="sm:col-span-2 flex flex-col gap-1.5">
      <legend class="text-sm font-semibold mb-1.5">{{ $t('address.country') }}</legend>
      <div class="inline-flex w-fit rounded-lg border border-line bg-surface-2 p-1" role="radiogroup">
        <button
          v-for="c in ADDRESS_COUNTRIES"
          :key="c"
          type="button"
          role="radio"
          :aria-checked="model.country === c"
          :class="['px-4 h-8 rounded-md text-sm font-semibold transition', model.country === c ? 'bg-surface text-primary-ink shadow-float' : 'text-ink-subtle hover:text-ink']"
          @click="setCountry(c)"
        >
          {{ $t(`address.country_${c}`) }}
        </button>
      </div>
    </fieldset>

    <label class="sm:col-span-2 flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.detail') }}</span>
      <textarea v-model="model.detail" rows="2" class="input-field" :placeholder="$t(model.country === 'LA' ? 'address.detail_hint_la' : 'address.detail_hint')" :required="required" />
    </label>

    <!-- Laos: province → district, village typed in -->
    <template v-if="model.country === 'LA'">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.province_la') }}</span>
        <select class="input-field" :value="model.province" :required="required" @change="lao.pickProvince(text($event))">
          <option value="" disabled>{{ $t('address.choose_province_la') }}</option>
          <option v-for="p in lao.provinces.value" :key="p.provinceId" :value="p.nameLo">{{ lao.label(p) }}</option>
        </select>
      </label>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.district_la') }}</span>
        <select v-model="model.district" class="input-field" :disabled="!model.province" :required="required">
          <option value="" disabled>{{ $t('address.choose_district_la') }}</option>
          <option v-for="d in lao.districts.value" :key="d.districtId" :value="d.nameLo">{{ lao.label(d) }}</option>
        </select>
      </label>

      <label class="sm:col-span-2 flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.village') }}</span>
        <input v-model.trim="model.village" class="input-field" maxlength="100" :placeholder="$t('address.village_hint')" :required="required" >
      </label>
    </template>

    <!-- Thailand: province → district → sub-district, which fills the zipcode -->
    <template v-else>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.province') }}</span>
        <select class="input-field" :value="thai.selected.provinceId" :required="required" @change="thai.pickProvince(num($event))">
          <option :value="0" disabled>{{ $t('address.choose_province') }}</option>
          <option v-for="p in thai.provinces.value" :key="p.provinceId" :value="p.provinceId">{{ thai.label(p) }}</option>
        </select>
      </label>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.district') }}</span>
        <select class="input-field" :value="thai.selected.districtId" :disabled="!thai.selected.provinceId" :required="required" @change="thai.pickDistrict(num($event))">
          <option :value="0" disabled>{{ $t('address.choose_district') }}</option>
          <option v-for="d in thai.districts.value" :key="d.districtId" :value="d.districtId">{{ thai.label(d) }}</option>
        </select>
      </label>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.sub_district') }}</span>
        <select class="input-field" :value="thai.selected.subDistrictId" :disabled="!thai.selected.districtId" @change="thai.pickSubDistrict(num($event))">
          <option :value="0" disabled>{{ $t('address.choose_sub_district') }}</option>
          <option v-for="s in thai.subDistricts.value" :key="s.subDistrictId" :value="s.subDistrictId">{{ thai.label(s) }}</option>
        </select>
      </label>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('address.zipcode') }}</span>
        <input v-model="model.zipcode" class="input-field tnum" inputmode="numeric" maxlength="5" >
      </label>
    </template>

    <p v-if="loadError" class="sm:col-span-2 text-sm text-danger">{{ loadError }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useLaoAddress } from '../../composables/useLaoAddress';
import { useThaiAddress } from '../../composables/useThaiAddress';
import { ADDRESS_COUNTRIES, type AddressCountry, type AddressModel } from '../../domain/models/Address';
import { getErrorMessage } from '../../utils/errors';

export type { AddressModel };

const model = defineModel<AddressModel>({ required: true });
withDefaults(defineProps<{ required?: boolean }>(), { required: true });

const lao = useLaoAddress(model.value);
const thai = useThaiAddress(model.value);
const num = (e: Event) => Number((e.target as HTMLSelectElement).value);
const text = (e: Event) => (e.target as HTMLSelectElement).value;

const loadError = ref('');
const loaded = new Set<AddressCountry>();
const loadLists = async (country: AddressCountry) => {
  if (loaded.has(country)) return;
  try {
    await (country === 'LA' ? lao.load() : thai.load());
    loaded.add(country);
  } catch (err) {
    loadError.value = getErrorMessage(err);
  }
};

// Switching country starts the place names afresh; the house/road line stays.
const setCountry = (country: AddressCountry) => {
  if (country === model.value.country) return;
  Object.assign(model.value, { country, province: '', district: '', village: '', subDistrict: '', zipcode: '' });
  void loadLists(country);
};

onMounted(() => loadLists(model.value.country));
// A page may fill in a saved address after the form is on screen.
watch(() => model.value.country, loadLists);
</script>
