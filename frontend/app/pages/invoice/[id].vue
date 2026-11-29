<template>
  <div class="min-h-screen bg-surface-2 py-6 print:bg-white print:py-0">
    <!-- Screen only: print or close; the A4 sheet below is what comes out of the printer -->
    <div class="mx-auto mb-4 flex w-full max-w-[210mm] justify-between gap-2 px-4 print:hidden">
      <button type="button" class="btn-primary" :disabled="!order" @click="print"><AppIcon name="print" class="h-4 w-4" />{{ $t('receipt.print') }}</button>
      <button type="button" class="btn-secondary" @click="close"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.close') }}</button>
    </div>

    <p v-if="error" class="mx-auto max-w-[210mm] px-4 text-sm text-danger">{{ error }}</p>
    <LoadingSpinner v-else-if="!order" />
    <article v-else class="invoice mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white text-black p-[14mm] shadow print:shadow-none text-[12px] leading-relaxed">
      <!-- Seller -->
      <header class="flex items-start justify-between gap-6 border-b-2 border-black pb-3">
        <div class="flex items-start gap-3">
          <img v-if="logo" :src="logo" alt="" class="h-16 w-16 object-contain">
          <div>
            <p class="text-[16px] font-bold">{{ shop?.name ?? order.shopName }}</p>
            <p v-if="shop?.nameEn" class="font-semibold">{{ shop.nameEn }}</p>
            <p v-if="address">{{ address }}</p>
            <p v-if="shop?.phone">{{ $t('receipt.phone') }} {{ shop.phone }}</p>
            <p v-if="shop?.taxId">{{ $t('invoice.tax_id') }} <span class="font-mono">{{ shop.taxId }}</span></p>
          </div>
        </div>
        <div class="text-right">
          <p class="text-[18px] font-bold">{{ shop?.vatRegistered ? $t('invoice.title_tax') : $t('invoice.title') }}</p>
          <p class="text-[11px] tracking-wide">{{ shop?.vatRegistered ? 'TAX INVOICE' : 'INVOICE' }}</p>
          <dl class="mt-2 grid grid-cols-[auto_auto] gap-x-3 justify-end text-left">
            <dt>{{ $t('invoice.number') }}</dt><dd class="font-mono font-semibold">{{ order.orderNo }}</dd>
            <dt>{{ $t('invoice.date') }}</dt><dd>{{ f.date(order.paidAt ?? order.createdAt) }}</dd>
            <dt>{{ $t('invoice.status') }}</dt><dd class="font-semibold">{{ order.paidAt ? $t('invoice.paid') : $t('invoice.unpaid') }}</dd>
          </dl>
        </div>
      </header>

      <!-- Buyer -->
      <section class="mt-4 grid grid-cols-[auto_1fr] gap-x-3">
        <span class="font-semibold">{{ $t('invoice.buyer') }}</span><span>{{ order.recipientName }}</span>
        <span class="font-semibold">{{ $t('receipt.phone') }}</span><span class="tnum">{{ order.contactPhone }}</span>
        <span class="font-semibold">{{ $t('invoice.address') }}</span><span class="whitespace-pre-line">{{ order.shippingAddress }}</span>
      </section>

      <!-- Lines -->
      <table class="mt-4 w-full border-collapse">
        <thead>
          <tr class="border-y border-black text-left">
            <th class="py-1.5 pr-2 w-8">#</th>
            <th class="py-1.5 pr-2">{{ $t('invoice.item') }}</th>
            <th class="py-1.5 pr-2 text-right">{{ $t('invoice.qty') }}</th>
            <th class="py-1.5 pr-2 text-right">{{ $t('invoice.unit_price') }}</th>
            <th class="py-1.5 text-right">{{ $t('invoice.amount') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, i) in order.items" :key="item.itemId" class="border-b border-gray-300 align-top">
            <td class="py-1.5 pr-2 tnum">{{ i + 1 }}</td>
            <td class="py-1.5 pr-2">
              {{ pick(item.name, item.nameEn) }}
              <span v-if="item.status !== 'normal'" class="text-[11px]"> · {{ $t(`itemStatus.${item.status}`) }}</span>
              <span class="block text-[10px] font-mono text-gray-600">{{ item.sku }}</span>
            </td>
            <td class="py-1.5 pr-2 text-right tnum">{{ item.qty }}</td>
            <td class="py-1.5 pr-2 text-right tnum">{{ money(item.unitPrice ?? 0) }}</td>
            <td class="py-1.5 text-right tnum">{{ money(item.lineTotal ?? (item.unitPrice ?? 0) * item.qty) }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Totals -->
      <section class="mt-3 ml-auto w-[85mm] grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 tnum">
        <span>{{ $t('invoice.subtotal') }}</span><span class="text-right">{{ money(order.subtotal ?? 0) }}</span>
        <template v-if="order.discount"><span>{{ $t('invoice.discount') }}</span><span class="text-right">−{{ money(order.discount) }}</span></template>
        <template v-if="order.shippingCost"><span>{{ $t('invoice.shipping') }}</span><span class="text-right">{{ money(order.shippingCost) }}</span></template>
        <template v-if="shop?.vatRegistered">
          <span class="text-gray-700">{{ $t('invoice.before_vat') }}</span><span class="text-right text-gray-700">{{ money(vat.beforeVat) }}</span>
          <span class="text-gray-700">{{ $t('invoice.vat', { rate: VAT_RATE }) }}</span><span class="text-right text-gray-700">{{ money(vat.vat) }}</span>
        </template>
        <span class="font-bold border-t border-black pt-1">{{ $t('invoice.total') }}</span><span class="text-right font-bold border-t border-black pt-1">{{ money(order.totalAmount ?? 0) }}</span>
      </section>
      <p class="mt-3 border border-black px-3 py-2"><span class="font-semibold">{{ $t('invoice.in_words') }}</span> {{ kipInLaoWords(order.totalAmount ?? 0) }}</p>
      <p v-if="shop?.vatRegistered" class="mt-1 text-[11px]">{{ $t('invoice.vat_included', { rate: VAT_RATE }) }}</p>

      <!-- Signatures -->
      <section class="mt-16 grid grid-cols-2 gap-12 text-center">
        <div><div class="border-t border-dotted border-black pt-1">{{ $t('invoice.sign_seller') }}</div></div>
        <div><div class="border-t border-dotted border-black pt-1">{{ $t('invoice.sign_buyer') }}</div></div>
      </section>
      <p class="mt-10 text-center text-[10px] text-gray-600">{{ $t('invoice.footer') }}</p>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import { shopRepository } from '../../infrastructure/api/ShopRepository';
import type { Order } from '../../domain/models/Order';
import type { ShopSummary } from '../../domain/models/User';
import { VAT_RATE, kipInLaoWords, vatInside } from '../../domain/models/Invoice';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { getErrorMessage } from '../../utils/errors';

// A4 invoice (tax invoice for VAT-registered shops) for one bill: the buyer from their account,
// the shop from the back office. Printed from the browser.
definePageMeta({ layout: false });

const route = useRoute();
const f = useFormat();
const { pick } = useLocalized();
const media = useMediaUrl();

const order = ref<Order | null>(null);
const shop = ref<ShopSummary | null>(null);
const error = ref('');

// Kip without the ₭ sign in table cells, as on paper invoices.
const money = (n: number) => Math.round(n).toLocaleString('en-US');
const logo = computed(() => media(shop.value?.logoUrl ?? null));
const address = computed(() => {
  const s = shop.value;
  return s ? [s.houseNo, s.village, s.district, s.province].filter(Boolean).join(', ') : '';
});
const vat = computed(() => vatInside(order.value?.totalAmount ?? 0));

const print = () => window.print();
const close = () => (window.history.length > 1 ? window.history.back() : window.close());

onMounted(async () => {
  try {
    order.value = await orderRepository.getOrder(Number(route.params.id));
    if (order.value.shopSlug) shop.value = await shopRepository.getBySlug(order.value.shopSlug).catch(() => null);
    document.title = `${order.value.orderNo}`;
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});
</script>

<style scoped>
@media print {
  @page { size: A4; margin: 0; }
  .invoice { width: 210mm; min-height: 297mm; }
}
</style>
