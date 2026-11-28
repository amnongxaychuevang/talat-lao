<template>
  <div class="flex flex-col gap-5 page-enter">
    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-10">#</th>
              <th class="whitespace-nowrap">{{ $t('order.courier') }}</th>
              <th class="whitespace-nowrap">{{ $t('shipping.label') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('shipping.base_fee') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('shipping.extra') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('shipping.example') }}</th>
              <th class="whitespace-nowrap">{{ $t('shipping.origin_branch') }}</th>
              <th class="whitespace-nowrap">{{ $t('cod.setting') }}</th>
              <th class="whitespace-nowrap">{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap pr-4">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rates" :key="r.courier">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="font-semibold whitespace-nowrap">{{ $t(`courier.${r.courier}`) }}</td>
              <td><input v-model.trim="r.label" class="input-field w-36" maxlength="60" ></td>
              <td class="text-right"><input v-model.number="r.baseFee" type="number" min="0" step="0.01" class="input-field w-22 text-right tnum" ></td>
              <td class="text-right"><input v-model.number="r.extraPerItem" type="number" min="0" step="0.01" class="input-field w-20 text-right tnum" ></td>
              <td class="text-right tnum text-ink-muted whitespace-nowrap">{{ f.money(shippingFee(r, 3)) }}</td>
              <td>
                <input v-if="r.courier !== 'pickup'" v-model.trim="r.originBranch" class="input-field w-36" maxlength="150" :placeholder="$t('shipping.origin_branch_hint')" :aria-label="$t('shipping.origin_branch')" >
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td>
                <span v-if="r.courier !== 'pickup'" class="flex items-center gap-2 whitespace-nowrap">
                  <input v-model="r.codEnabled" type="checkbox" :aria-label="$t('cod.setting')" >
                  <input v-model.number="r.codFee" type="number" min="0" step="0.01" class="input-field w-22 text-right tnum" :disabled="!r.codEnabled" :aria-label="$t('cod.fee')" :title="$t('cod.fee')" >
                </span>
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td class="whitespace-nowrap"><label class="flex items-center gap-1.5 text-sm"><input v-model="r.isActive" type="checkbox" >{{ r.isActive ? $t('shipping.on') : $t('shipping.off') }}</label></td>
              <td class="text-right whitespace-nowrap pr-4">
                <button type="button" class="btn-primary px-3" :disabled="savingCourier === r.courier" @click="save(r)">
                  <AppIcon name="check" class="h-4 w-4" />{{ $t('common.save') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <p class="text-xs text-ink-subtle">{{ $t('shipping.rule') }} {{ $t('cod.setting_hint') }}</p>

    <!-- Couriers' tracking pages: the parcel number on bills becomes a link -->
    <section v-if="!loading" class="panel p-5 flex flex-col gap-3">
      <div>
        <h2 class="font-bold">{{ $t('tracking.title') }}</h2>
        <p class="text-xs text-ink-subtle">{{ $t('tracking.hint') }}</p>
      </div>
      <div v-for="r in rates.filter((x) => x.courier !== 'pickup')" :key="r.courier" class="grid gap-2 sm:grid-cols-[10rem_1fr_10rem] sm:items-center">
        <span class="text-sm font-semibold">{{ $t(`courier.${r.courier}`) }}</span>
        <input v-model.trim="r.trackingUrl" type="url" class="input-field font-mono text-sm" maxlength="300" placeholder="https://…/track?no={no}" :aria-label="$t('tracking.url_for', { courier: $t(`courier.${r.courier}`) })" >
        <span class="flex items-center justify-end gap-2">
          <a v-if="trackingLink(r.trackingUrl, 'TEST123')" :href="trackingLink(r.trackingUrl, 'TEST123')!" target="_blank" rel="noopener noreferrer" class="btn-ghost px-2 text-sm">{{ $t('tracking.try') }}</a>
          <button type="button" class="btn-primary px-3" :disabled="savingCourier === r.courier" @click="save(r)"><AppIcon name="check" class="h-4 w-4" />{{ $t('common.save') }}</button>
        </span>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { shippingFee, trackingLink, type Courier, type ShippingRate } from '../../domain/models/Catalog';
import { forgetTrackingLinks } from '../../composables/useTrackingLink';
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
    Object.assign(r, await catalogRepository.updateShippingRate(r.courier, { label: r.label, baseFee: r.baseFee, extraPerItem: r.extraPerItem, originBranch: r.originBranch || null, codEnabled: r.codEnabled, codFee: Number(r.codFee) || 0, trackingUrl: r.trackingUrl || null, isActive: r.isActive }));
    forgetTrackingLinks();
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
