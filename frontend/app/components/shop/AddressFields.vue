<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <label class="sm:col-span-2 flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.detail') }}</span>
      <textarea v-model="model.detail" rows="2" class="input-field" :placeholder="$t('address.detail_hint')" :required="required" />
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.province') }}</span>
      <select class="input-field" :value="model.province" :required="required" @change="pickProvince(selected($event))">
        <option value="" disabled>{{ $t('address.choose_province') }}</option>
        <option v-for="p in provinces" :key="p.provinceId" :value="p.nameLo">{{ label(p) }}</option>
      </select>
    </label>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.district') }}</span>
      <select v-model="model.district" class="input-field" :disabled="!model.province" :required="required">
        <option value="" disabled>{{ $t('address.choose_district') }}</option>
        <option v-for="d in districts" :key="d.districtId" :value="d.nameLo">{{ label(d) }}</option>
      </select>
    </label>

    <label class="sm:col-span-2 flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('address.village') }}</span>
      <input v-model.trim="model.village" class="input-field" maxlength="100" :placeholder="$t('address.village_hint')" :required="required" >
    </label>

    <p v-if="loadError" class="sm:col-span-2 text-sm text-danger">{{ loadError }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useAddressLists } from '../../composables/useAddressLists';
import type { AddressModel } from '../../domain/models/Address';
import { getErrorMessage } from '../../utils/errors';

export type { AddressModel };

// Province → district from the Lao lists, the village typed in (as in security-guard).
const model = defineModel<AddressModel>({ required: true });
withDefaults(defineProps<{ required?: boolean }>(), { required: true });

const { provinces, districts, label, load, pickProvince } = useAddressLists(model.value);
const selected = (e: Event) => (e.target as HTMLSelectElement).value;

const loadError = ref('');
onMounted(async () => {
  try {
    await load();
  } catch (err) {
    loadError.value = getErrorMessage(err);
  }
});
</script>
