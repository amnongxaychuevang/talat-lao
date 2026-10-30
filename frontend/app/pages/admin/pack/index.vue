<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and status filter (with live counts) side by side, same as the orders page -->
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="input" :placeholder="$t('pack.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="status" class="input-field w-auto" :aria-label="$t('product.status')" @change="reload">
        <option v-for="s in PACK_STATUSES" :key="s" :value="s">{{ $t(`orderStatus.${s}`) }} ({{ counts[s] ?? 0 }})</option>
      </select>
      <button type="button" class="btn-secondary" :disabled="loading" :aria-label="$t('common.refresh')" @click="load"><AppIcon name="refresh" class="h-4 w-4" /></button>
    </div>

    <LoadingSpinner v-if="loading && !orders.length" />
    <p v-else-if="error" class="panel p-6 text-center text-danger">{{ error }}</p>
    <p v-else-if="!orders.length" class="panel py-16 text-center text-sm text-ink-subtle">{{ $t('pack.none') }}</p>
    <div v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <NuxtLink v-for="o in orders" :key="o.orderId" :to="`/admin/pack/${o.orderId}`" class="panel p-4 flex flex-col gap-2 hover:border-primary">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono font-bold">{{ o.orderNo }}</span>
          <StatusBadge :status="o.status" />
        </div>
        <p class="text-sm"><span class="font-semibold">{{ o.recipientName }}</span> · {{ o.contactPhone }}</p>
        <p class="text-xs text-ink-muted line-clamp-2">{{ o.shippingAddress }}</p>
        <div class="flex items-center justify-between text-sm border-t border-line pt-2">
          <span>{{ o.courier ? $t(`courier.${o.courier}`) : '—' }}</span>
          <span class="font-bold tnum">{{ $t('order.pieces', { count: o.totalQty }) }}</span>
        </div>
      </NuxtLink>
    </div>
    <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :page-size-options="[12, 24, 48, 96]" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
  </div>
</template>

<script setup lang="ts">
import { onOrderActivity } from '../../../composables/useOrderAlerts';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import { PACK_STATUSES, type Order, type OrderStatus } from '../../../domain/models/Order';
import { useSearch } from '../../../composables/useSearch';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

// New orders/slips while the page is open show up without a reload.
onOrderActivity(() => void load());

const orders = ref<Order[]>([]);
const counts = ref<Partial<Record<OrderStatus, number>>>({});
const total = ref(0);
const page = ref(1);
const limit = ref(24);
const status = ref<OrderStatus>('confirmed');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [res, c] = await Promise.all([
      orderRepository.getOrders({ search: search.value, status: status.value, page: page.value, limit: limit.value }),
      orderRepository.getStatusCounts(),
    ]);
    orders.value = res.orders;
    total.value = res.total;
    counts.value = c;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const { input, search, onInput, clear } = useSearch(() => { page.value = 1; void load(); });
const reload = () => { page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

// New bills from the admin show up without reloading the page.
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  void load();
  timer = setInterval(load, 60_000);
});
onBeforeUnmount(() => timer && clearInterval(timer));
</script>
