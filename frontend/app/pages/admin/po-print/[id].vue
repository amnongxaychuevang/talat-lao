<template>
  <div class="min-h-screen bg-surface-2 py-6 print:bg-white print:py-0">
    <!-- A purchase order on A4, to print or save as PDF for the supplier -->
    <div class="mx-auto mb-4 flex max-w-[210mm] justify-between gap-2 px-4 print:hidden">
      <button type="button" class="btn-primary" :disabled="!po" @click="print"><AppIcon name="print" class="h-4 w-4" />{{ $t('receipt.print') }}</button>
      <button type="button" class="btn-secondary" @click="close"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.close') }}</button>
    </div>
    <p v-if="error" class="mx-auto max-w-[210mm] px-4 text-sm text-danger">{{ error }}</p>
    <article v-else-if="po" class="mx-auto max-w-[210mm] bg-white text-black p-[14mm] shadow print:shadow-none text-[13px] leading-relaxed">
      <header class="flex items-start justify-between gap-6 border-b border-black/20 pb-4">
        <div>
          <img v-if="shop.logo.value" :src="shop.logo.value" alt="" class="mb-2 h-12 w-12 object-contain">
          <p class="text-lg font-bold">{{ shop.name.value }}</p>
          <p v-if="shop.address.value" class="whitespace-pre-line">{{ shop.address.value }}</p>
          <p v-if="profile?.shopPhone">{{ $t('receipt.phone') }} {{ profile.shopPhone }}</p>
        </div>
        <div class="text-right">
          <p class="text-2xl font-extrabold">{{ $t('po.document') }}</p>
          <p class="font-mono">{{ po.poNo }}</p>
          <p>{{ $t('order.date') }}: {{ f.date(po.createdAt) }}</p>
          <p v-if="po.expectedAt">{{ $t('po.expected') }}: {{ f.date(po.expectedAt) }}</p>
        </div>
      </header>
      <section class="py-4">
        <p class="text-xs uppercase tracking-wide text-black/60">{{ $t('po.to') }}</p>
        <p class="font-bold">{{ po.supplier.name }}</p>
        <p v-if="po.supplier.contactName">{{ po.supplier.contactName }}</p>
        <p v-if="po.supplier.phone">{{ po.supplier.phone }}</p>
        <p v-if="po.supplier.address" class="whitespace-pre-line">{{ po.supplier.address }}</p>
      </section>
      <table class="w-full border-collapse">
        <thead>
          <tr class="border-y border-black/30 text-left">
            <th class="py-1.5 w-10">#</th>
            <th class="py-1.5">{{ $t('product.sku') }}</th>
            <th class="py-1.5">{{ $t('product.name') }}</th>
            <th class="py-1.5 text-right">{{ $t('po.qty') }}</th>
            <th v-if="withCost" class="py-1.5 text-right">{{ $t('po.cost') }}</th>
            <th v-if="withCost" class="py-1.5 text-right">{{ $t('po.line_total') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(i, n) in po.items" :key="i.itemId" class="border-b border-black/10">
            <td class="py-1.5">{{ n + 1 }}</td>
            <td class="py-1.5 font-mono">{{ i.sku }}</td>
            <td class="py-1.5">{{ [i.name, i.color, i.size].filter(Boolean).join(' · ') }}</td>
            <td class="py-1.5 text-right tnum">{{ f.number(i.qty) }}</td>
            <td v-if="withCost" class="py-1.5 text-right tnum">{{ f.money(i.costPerUnit) }}</td>
            <td v-if="withCost" class="py-1.5 text-right tnum">{{ f.money((i.costPerUnit ?? 0) * i.qty) }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="font-bold">
            <td colspan="3" class="py-2 text-right">{{ $t('checkout.total') }}</td>
            <td class="py-2 text-right tnum">{{ f.number(po.totalQty) }}</td>
            <td v-if="withCost" />
            <td v-if="withCost" class="py-2 text-right tnum">{{ f.money(po.totalCost) }}</td>
          </tr>
        </tfoot>
      </table>
      <p v-if="po.note" class="mt-4 whitespace-pre-line"><span class="font-semibold">{{ $t('common.note') }}:</span> {{ po.note }}</p>
      <div class="mt-16 grid grid-cols-2 gap-16 text-center">
        <p class="border-t border-black/40 pt-1">{{ $t('po.sign_buyer') }}</p>
        <p class="border-t border-black/40 pt-1">{{ $t('po.sign_supplier') }}</p>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { purchasingRepository } from '../../../infrastructure/api/PurchasingRepository';
import type { PurchaseOrder } from '../../../domain/models/Purchasing';
import { useShop } from '../../../composables/useShop';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: false });

const route = useRoute();
const f = useFormat();
const shop = useShop();
const profile = shop.profile;
const po = ref<PurchaseOrder | null>(null);
const error = ref('');
// Prices appear only for the admin (the sales desk never sees cost).
const withCost = computed(() => po.value?.totalCost !== undefined);

useHead({ title: () => po.value?.poNo ?? '' });
const print = () => window.print();
const close = () => window.close();

onMounted(async () => {
  try {
    po.value = await purchasingRepository.getPurchaseOrder(Number(route.params.id));
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});
</script>

<style scoped>
@media print {
  @page { size: A4; margin: 0; }
}
</style>
