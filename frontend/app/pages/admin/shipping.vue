<template>
  <div class="max-w-4xl flex flex-col gap-5 page-enter">
    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <table v-else class="data-table w-full">
        <thead>
          <tr>
            <th class="w-12">#</th>
            <th>{{ $t('order.courier') }}</th>
            <th>{{ $t('shipping.label') }}</th>
            <th class="text-right">{{ $t('shipping.base_fee') }}</th>
            <th class="text-right">{{ $t('shipping.extra') }}</th>
            <th class="text-right">{{ $t('shipping.example') }}</th>
            <th>{{ $t('product.status') }}</th>
            <th class="w-24 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in rates" :key="r.courier">
            <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
            <td class="font-semibold">{{ $t(`courier.${r.courier}`) }}</td>
            <td><input v-model.trim="r.label" class="input-field" maxlength="60" ></td>
            <td class="text-right"><input v-model.number="r.baseFee" type="number" min="0" step="0.01" class="input-field w-24 text-right tnum" ></td>
            <td class="text-right"><input v-model.number="r.extraPerItem" type="number" min="0" step="0.01" class="input-field w-24 text-right tnum" ></td>
            <td class="text-right tnum text-ink-muted">{{ f.money(shippingFee(r, 3)) }}</td>
            <td><label class="flex items-center gap-2 text-sm"><input v-model="r.isActive" type="checkbox" >{{ r.isActive ? $t('shipping.on') : $t('shipping.off') }}</label></td>
            <td class="text-right"><button type="button" class="btn-primary px-3" :disabled="savingCourier === r.courier" @click="save(r)">{{ $t('common.save') }}</button></td>
          </tr>
        </tbody>
      </table>
    </section>
    <p class="text-xs text-ink-subtle">{{ $t('shipping.rule') }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { shippingFee, type Courier, type ShippingRate } from '../../domain/models/Catalog';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();
const rates = ref<ShippingRate[]>([]);
const loading = ref(false);
const savingCourier = ref<Courier | null>(null);

const save = async (r: ShippingRate) => {
  savingCourier.value = r.courier;
  try {
    Object.assign(r, await catalogRepository.updateShippingRate(r.courier, { label: r.label, baseFee: r.baseFee, extraPerItem: r.extraPerItem, isActive: r.isActive }));
    void dialog.success(t('common.saved'));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    savingCourier.value = null;
  }
};

onMounted(async () => {
  loading.value = true;
  try {
    rates.value = await catalogRepository.getShippingRates(true);
  } finally {
    loading.value = false;
  }
});
</script>
