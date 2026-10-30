<template>
  <div class="flex flex-col gap-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('shop.my_orders')">
      <SearchInput v-model="input" :placeholder="$t('order.search_placeholder')" @input="onInput" @clear="clear" />
    </PageHeader>

    <div class="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
      <button v-for="s in filters" :key="s || 'all'" type="button" :class="chip(status === s)" @click="setStatus(s)">
        {{ s ? $t(`orderStatus.${s}`) : $t('common.all') }}
      </button>
    </div>

    <LoadingSpinner v-if="loading && !orders.length" />
    <p v-else-if="error" class="panel p-6 text-center text-danger">{{ error }}</p>
    <div v-else-if="!orders.length" class="panel py-16 text-center">
      <p class="font-medium mb-4">{{ $t('order.none') }}</p>
      <NuxtLink to="/" class="btn-primary">{{ $t('shop.back_home') }}</NuxtLink>
    </div>
    <div v-else class="flex flex-col gap-3">
      <div v-for="o in orders" :key="o.orderId" class="contents">
        <CustomerOrderView v-if="openId === o.orderId" :order="o" :upload="uploaderFor(o.orderId)" :cancel="cancelFor(o.orderId)" @updated="replace" />
        <button v-else type="button" class="panel px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-left hover:border-line-strong" @click="openId = o.orderId">
          <span class="font-mono font-semibold">{{ o.orderNo }}</span>
          <span class="text-sm text-ink-subtle">{{ f.dateTime(o.createdAt) }}</span>
          <span class="text-sm">{{ $t('order.pieces', { count: o.totalQty }) }}</span>
          <span class="flex-1" />
          <span class="font-bold tnum">{{ f.money(o.totalAmount) }}</span>
          <StatusBadge :status="o.status" />
        </button>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" @update:page="goTo" @update:page-size="setLimit" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import CustomerOrderView from '../../components/shop/CustomerOrderView.vue';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import type { Order, OrderStatus } from '../../domain/models/Order';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';

const f = useFormat();
const orders = ref<Order[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref<OrderStatus | ''>('');
const openId = ref<number | null>(null);
const loading = ref(false);
const error = ref('');

const filters: (OrderStatus | '')[] = ['', 'pending_payment', 'paid', 'confirmed', 'packed', 'shipped', 'cancelled'];
const chip = (active: boolean) => [
  'shrink-0 px-3 h-8 rounded-full border text-xs font-semibold',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await orderRepository.getMyOrders({ search: search.value, status: status.value || undefined, page: page.value, limit: limit.value });
    orders.value = res.orders;
    total.value = res.total;
    // Open the first unpaid order so the slip upload is right there.
    openId.value ??= res.orders.find((o) => o.status === 'pending_payment')?.orderId ?? null;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const { input, search, onInput, clear } = useSearch(() => { page.value = 1; void load(); });
const setStatus = (s: OrderStatus | '') => { status.value = s; page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };
const uploaderFor = (orderId: number) => (file: File) => orderRepository.uploadSlip(orderId, file);
const cancelFor = (orderId: number) => () => orderRepository.cancelMyOrder(orderId);
const replace = (order: Order) => {
  orders.value = orders.value.map((o) => (o.orderId === order.orderId ? order : o));
};

onMounted(load);
</script>
