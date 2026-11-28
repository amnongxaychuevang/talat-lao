<template>
  <div class="min-h-screen bg-surface-2 py-6 print:bg-white print:py-0">
    <!-- Controls (hidden on print) -->
    <div class="mx-auto mb-4 flex max-w-[105mm] justify-between gap-2 px-4 print:hidden">
      <button type="button" class="btn-primary" :disabled="!order" @click="print">
        <AppIcon name="print" class="h-4 w-4" />{{ $t('label.print_label') }}
      </button>
      <button type="button" class="btn-secondary" @click="close"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.close') }}</button>
    </div>
    <p v-if="error" class="mx-auto max-w-[105mm] px-4 text-sm text-danger">{{ error }}</p>

    <!-- A6 Label 105×148mm -->
    <article
      v-else-if="order"
      class="mx-auto max-w-[105mm] min-h-[148mm] bg-white text-black shadow print:shadow-none
             flex flex-col text-[11px] leading-snug border border-black/20 print:border-0"
    >
      <!-- SENDER -->
      <section class="p-3 border-b border-black/20">
        <p class="text-[9px] uppercase tracking-widest font-bold text-black/50 mb-1">{{ $t('label.from') }}</p>
        <div class="flex items-center gap-2">
          <img v-if="shopLogo" :src="shopLogo" alt="" class="h-8 w-8 object-contain rounded shrink-0">
          <div>
            <p class="font-bold text-sm leading-tight">{{ shopName }}</p>
            <p v-if="shopPhone" class="text-black/70">{{ shopPhone }}</p>
            <p v-if="shopAddress" class="text-black/70 whitespace-pre-line">{{ shopAddress }}</p>
          </div>
        </div>
      </section>

      <!-- RECIPIENT -->
      <section class="p-3 border-b border-black/20 flex-1">
        <p class="text-[9px] uppercase tracking-widest font-bold text-black/50 mb-1">{{ $t('label.to') }}</p>
        <p class="font-bold text-base leading-tight">{{ order.recipientName }}</p>
        <p class="font-semibold text-black/80">{{ order.contactPhone }}</p>
        <p class="mt-1 text-black/70 whitespace-pre-line">{{ order.shippingAddress }}</p>
      </section>

      <!-- COURIER + BRANCH -->
      <section v-if="order.courier || order.destinationBranch" class="px-3 py-2 border-b border-black/20 flex flex-wrap gap-x-4 gap-y-0.5">
        <span v-if="order.courier">
          <span class="text-black/50">{{ $t('order.courier') }}: </span>
          <strong>{{ $t(`courier.${order.courier}`) }}</strong>
        </span>
        <span v-if="order.destinationBranch">
          <span class="text-black/50">{{ $t('checkout.destination_branch') }}: </span>
          <strong>{{ order.destinationBranch }}</strong>
        </span>
      </section>

      <!-- ORDER NO (barcode style) -->
      <section class="px-3 py-2 border-b border-black/20 text-center">
        <p class="text-[9px] uppercase tracking-widest font-bold text-black/50 mb-0.5">{{ $t('order.order_no') }}</p>
        <p class="font-mono font-extrabold text-lg tracking-widest">{{ order.orderNo }}</p>
        <!-- Simple barcode lines decoration -->
        <div class="flex justify-center gap-px mt-1 h-5 print:h-6">
          <span v-for="n in 42" :key="n" class="bg-black" :style="{ width: n % 5 === 0 ? '2px' : '1px', opacity: n % 7 === 0 ? '1' : n % 3 === 0 ? '0.6' : '0.9' }" />
        </div>
      </section>

      <!-- COD -->
      <section v-if="order.paymentMethod === 'cod'" class="px-3 py-2 bg-black text-white text-center">
        <p class="text-[9px] uppercase tracking-widest font-bold opacity-70 mb-0.5">{{ $t('label.cod_collect') }}</p>
        <p class="font-bold text-xl tnum">{{ f.money(order.totalAmount) }}</p>
      </section>

      <!-- Date printed -->
      <footer class="px-3 py-1.5 text-[9px] text-black/40 flex justify-between">
        <span>{{ order.orderNo }}</span>
        <span>{{ f.date(new Date().toISOString()) }}</span>
      </footer>
    </article>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { orderRepository } from '../../../../infrastructure/api/OrderRepository';
import type { Order } from '../../../../domain/models/Order';
import { useShop } from '../../../../composables/useShop';
import { useFormat } from '../../../../composables/useFormat';
import { getErrorMessage } from '../../../../utils/errors';

definePageMeta({ layout: false });

const route = useRoute();
const f = useFormat();
const shop = useShop();
const shopLogo = shop.logo;
const shopName = shop.name;
const shopPhone = computed(() => shop.profile.value?.shopPhone ?? '');
const shopAddress = shop.address;

const order = ref<Order | null>(null);
const error = ref('');

useHead({ title: () => order.value ? `Label – ${order.value.orderNo}` : 'Shipping Label' });
const print = () => window.print();
const close = () => window.close();

onMounted(async () => {
  try {
    order.value = await orderRepository.getOrder(Number(route.params.id));
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});
</script>

<style scoped>
@media print {
  @page { size: 105mm 148mm; margin: 0; }
}
</style>
