<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <label class="sm:col-span-2 flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.detail') }}</span>
      <textarea v-model="model.detail" rows="2" class="input-field" :placeholder="$t('address.detail_hint')" :required="required" />
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.province') }}</span>
      <select class="input-field" :value="selected.provinceId" :required="required" @change="pickProvince(num($event))">
        <option :value="0" disabled>{{ $t('address.choose_province') }}</option>
        <option v-for="p in provinces" :key="p.provinceId" :value="p.provinceId">{{ label(p) }}</option>
      </select>
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.district') }}</span>
      <select class="input-field" :value="selected.districtId" :disabled="!selected.provinceId" :required="required" @change="pickDistrict(num($event))">
        <option :value="0" disabled>{{ $t('address.choose_district') }}</option>
        <option v-for="d in districts" :key="d.districtId" :value="d.districtId">{{ label(d) }}</option>
      </select>
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.sub_district') }}</span>
      <select class="input-field" :value="selected.subDistrictId" :disabled="!selected.districtId" @change="pickSubDistrict(num($event))">
        <option :value="0" disabled>{{ $t('address.choose_sub_district') }}</option>
        <option v-for="s in subDistricts" :key="s.subDistrictId" :value="s.subDistrictId">{{ label(s) }}</option>
      </select>
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.zipcode') }}</span>
      <input v-model="model.zipcode" class="input-field tnum" inputmode="numeric" maxlength="5" >
    </label>

    <p v-if="loadError" class="sm:col-span-2 text-sm text-danger">{{ loadError }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useThaiAddress, type ThaiAddressValue } from '../../composables/useThaiAddress';
import { getErrorMessage } from '../../utils/errors';

export type AddressModel = ThaiAddressValue & { detail: string };

const model = defineModel<AddressModel>({ required: true });
withDefaults(defineProps<{ required?: boolean }>(), { required: true });

const { provinces, districts, subDistricts, selected, label, load, pickProvince, pickDistrict, pickSubDistrict } = useThaiAddress(model.value);
const num = (e: Event) => Number((e.target as HTMLSelectElement).value);

const loadError = ref('');
onMounted(async () => {
  try {
    await load();
  } catch (err) {
    loadError.value = getErrorMessage(err);
  }
});
</script>
