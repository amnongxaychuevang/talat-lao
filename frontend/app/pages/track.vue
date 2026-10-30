<template>
  <div class="max-w-2xl mx-auto flex flex-col gap-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('shop.track_order')" :subtitle="$t('track.subtitle')" />

    <div v-if="placed && order" class="rounded border border-success-line bg-success-soft px-4 py-3 text-sm text-success font-semibold">
      {{ $t('track.placed') }}
    </div>

    <form class="panel p-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end" @submit.prevent="find">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('order.order_no') }}</span>
        <input v-model.trim="orderNo" class="input-field font-mono" required maxlength="40" >
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
        <input v-model.trim="phone" class="input-field tnum" required inputmode="tel" maxlength="30" >
      </label>
      <button type="submit" class="btn-primary" :disabled="loading">{{ $t('track.find') }}</button>
    </form>

    <LoadingSpinner v-if="loading" padding="py-8" />
    <p v-else-if="error" role="alert" class="panel p-5 text-center text-danger">{{ error }}</p>
    <CustomerOrderView v-else-if="order" :order="order" :upload="upload" :cancel="cancel" @updated="order = $event" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CustomerOrderView from '../components/shop/CustomerOrderView.vue';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import type { Order } from '../domain/models/Order';
import { getErrorMessage } from '../utils/errors';

const route = useRoute();
const router = useRouter();
const orderNo = ref(String(route.query.orderNo ?? ''));
const phone = ref(String(route.query.phone ?? ''));
const placed = computed(() => route.query.placed === '1');
const order = ref<Order | null>(null);
const loading = ref(false);
const error = ref('');

const find = async () => {
  loading.value = true;
  error.value = '';
  order.value = null;
  try {
    order.value = await orderRepository.track(orderNo.value, phone.value);
    router.replace({ query: { orderNo: orderNo.value, phone: phone.value, placed: route.query.placed } });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const upload = (file: File) => orderRepository.uploadGuestSlip(orderNo.value, phone.value, file);
const cancel = () => orderRepository.cancelGuestOrder(orderNo.value, phone.value);

onMounted(() => {
  if (orderNo.value && phone.value) void find();
});
</script>
