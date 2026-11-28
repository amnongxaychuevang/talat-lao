<template>
  <div class="receipt-page min-h-screen bg-surface-2 py-6 print:bg-white print:py-0">
    <!-- Screen only: print again or close; the paper below is what comes out of the printer -->
    <div class="mx-auto mb-4 flex w-[80mm] justify-between gap-2 print:hidden">
      <button type="button" class="btn-primary" :disabled="!order" @click="print"><AppIcon name="print" class="h-4 w-4" />{{ $t('receipt.print') }}</button>
      <button type="button" class="btn-secondary" @click="close"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.close') }}</button>
    </div>

    <p v-if="error" class="mx-auto w-[80mm] text-sm text-danger">{{ error }}</p>
    <article v-else-if="order" class="receipt mx-auto w-[80mm] bg-white text-black px-[4mm] py-[5mm] shadow print:shadow-none">
      <header class="text-center">
        <img v-if="shop.logo.value" :src="shop.logo.value" alt="" class="mx-auto mb-1 h-12 w-12 object-contain">
        <p class="text-[15px] font-bold leading-tight">{{ shop.name.value }}</p>
        <p v-if="shop.address.value" class="whitespace-pre-line">{{ shop.address.value }}</p>
        <p v-if="profile?.shopPhone">{{ $t('receipt.phone') }} {{ profile.shopPhone }}</p>
      </header>

      <hr class="dash">
      <dl class="grid grid-cols-[auto_1fr] gap-x-2">
        <dt>{{ $t('receipt.bill_no') }}</dt><dd class="text-right font-mono">{{ order.orderNo }}</dd>
        <dt>{{ $t('receipt.date') }}</dt><dd class="text-right">{{ f.dateTime(order.createdAt) }}</dd>
        <template v-if="order.createdBy"><dt>{{ $t('receipt.cashier') }}</dt><dd class="text-right">{{ order.createdBy }}</dd></template>
        <template v-if="order.customer"><dt>{{ $t('receipt.customer') }}</dt><dd class="text-right">{{ order.customer.fullName || order.customer.username }}</dd></template>
      </dl>

      <hr class="dash">
      <ul class="flex flex-col gap-1">
        <li v-for="item in order.items" :key="item.itemId">
          <p class="leading-tight">{{ pick(item.name, item.nameEn) }}<template v-if="item.status !== 'normal'"> ({{ $t(`itemStatus.${item.status}`) }})</template></p>
          <p class="flex justify-between tnum">
            <span>{{ item.qty }} × {{ f.money(item.unitPrice) }}</span>
            <span>{{ f.money(item.lineTotal ?? (item.unitPrice ?? 0) * item.qty) }}</span>
          </p>
        </li>
      </ul>

      <hr class="dash">
      <dl class="grid grid-cols-[1fr_auto] gap-x-2 tnum">
        <dt>{{ $t('checkout.subtotal') }}</dt><dd class="text-right">{{ f.money(order.subtotal) }}</dd>
        <template v-if="order.discount"><dt>{{ $t('order.discount') }}<template v-if="order.couponCode"> ({{ order.couponCode }})</template></dt><dd class="text-right">−{{ f.money(order.discount) }}</dd></template>
        <template v-if="order.shippingCost"><dt>{{ $t('checkout.shipping') }}</dt><dd class="text-right">{{ f.money(order.shippingCost) }}</dd></template>
        <dt class="text-[14px] font-bold">{{ $t('checkout.total') }}</dt><dd class="text-right text-[14px] font-bold">{{ f.money(order.totalAmount) }}</dd>
      </dl>
      <p class="mt-1 text-center font-bold">
        {{ order.paymentMethod === 'cod' && !order.paidAt ? $t('receipt.cod_due', { amount: f.money(order.totalAmount) }) : order.paidAt ? $t('receipt.paid') : $t('receipt.unpaid') }}
      </p>

      <hr class="dash">
      <p class="text-center">{{ $t('receipt.thanks') }}</p>
    </article>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import type { Order } from '../../../domain/models/Order';
import { useShop } from '../../../composables/useShop';
import { useFormat } from '../../../composables/useFormat';
import { useLocalized } from '../../../composables/useLocalized';
import { getErrorMessage } from '../../../utils/errors';

// Its own page with no menu: an 80mm thermal printer prints exactly the paper.
definePageMeta({ layout: false });

const route = useRoute();
const f = useFormat();
const { pick } = useLocalized();
const shop = useShop();
const profile = shop.profile;
const order = ref<Order | null>(null);
const error = ref('');

useHead({ title: () => order.value?.orderNo ?? '' });

const print = () => window.print();
const close = () => window.close();

onMounted(async () => {
  try {
    order.value = await orderRepository.getOrder(Number(route.params.id));
    // Opened from "print receipt": straight to the printer once the logo has loaded.
    if (route.query.print === '1') {
      const logo = document.querySelector<HTMLImageElement>('.receipt img');
      if (logo && !logo.complete) await new Promise((r) => { logo.onload = r; logo.onerror = r; });
      setTimeout(print, 150);
    }
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});
</script>

<style scoped>
.receipt {
  font-size: 12px;
  line-height: 1.45;
}
.dash {
  margin: 2.5mm 0;
  border: 0;
  border-top: 1px dashed #000;
}
@media print {
  @page {
    size: 80mm auto;
    margin: 0;
  }
}
</style>
