<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.orders')" :subtitle="$t('orders.subtitle')">
      <SearchInput v-model="input" :placeholder="$t('order.search_placeholder')" @input="onInput" @clear="clear" />
      <ExportButtons path="/orders/export" :filters="{ search, status, slipStatus }" :file-name="`orders-${shopToday()}`" />
      <NuxtLink to="/admin/pos" class="btn-primary"><AppIcon name="plus" class="h-4 w-4" />{{ $t('nav.pos') }}</NuxtLink>
    </PageHeader>

    <!-- Status tabs with live counts -->
    <div class="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
      <button type="button" :class="chip(!status && !slipStatus)" @click="setFilter('', '')">{{ $t('common.all') }}</button>
      <button type="button" :class="chip(slipStatus === 'pending_review')" @click="setFilter('', 'pending_review')">
        {{ $t('dashboard.slips_to_check') }}
      </button>
      <button v-for="s in ORDER_STATUSES" :key="s" type="button" :class="chip(status === s)" @click="setFilter(s, '')">
        {{ $t(`orderStatus.${s}`) }} <span class="tnum opacity-75">{{ counts[s] ?? 0 }}</span>
      </button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !orders.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!orders.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('order.none') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th>{{ $t('order.order_no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('order.customer') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
              <th class="text-right">{{ $t('checkout.total') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('order.profit') }}</th>
              <th>{{ $t('order.slip') }}</th>
              <th>{{ $t('order.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in orders" :key="o.orderId" class="cursor-pointer" @click="router.push(`/admin/orders/${o.orderId}`)">
              <td>
                <NuxtLink :to="`/admin/orders/${o.orderId}`" class="font-mono font-semibold text-primary-ink" @click.stop>{{ o.orderNo }}</NuxtLink>
                <span v-if="o.channel === 'staff'" class="ml-1.5 badge-neutral">{{ $t('order.channel_staff') }}</span>
              </td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(o.createdAt) }}</td>
              <td>
                <span class="block">{{ o.recipientName }}</span>
                <span class="block text-xs text-ink-subtle">{{ o.customer?.username ?? $t('order.guest') }} · {{ o.contactPhone }}</span>
              </td>
              <td class="text-right tnum">{{ o.totalQty }}</td>
              <td class="text-right tnum font-semibold">{{ f.money(o.totalAmount) }}</td>
              <td v-if="authStore.isAdmin" :class="['text-right tnum', (o.profit ?? 0) < 0 ? 'text-danger' : 'text-success']">{{ f.money(o.profit) }}</td>
              <td><StatusBadge v-if="o.slipStatus && o.slipStatus !== 'none'" :status="o.slipStatus" group="slipStatus" /></td>
              <td><StatusBadge :status="o.status" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import ExportButtons from '../../../components/admin/ExportButtons.vue';
import { onOrderActivity } from '../../../composables/useOrderAlerts';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import { ORDER_STATUSES, type Order, type OrderStatus } from '../../../domain/models/Order';
import { useAuthStore } from '../../../application/stores/auth';
import { shopToday, useFormat } from '../../../composables/useFormat';
import { useSearch } from '../../../composables/useSearch';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

// New orders/slips while the page is open show up without a reload.
onOrderActivity(() => void load());

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const f = useFormat();

const orders = ref<Order[]>([]);
const counts = ref<Partial<Record<OrderStatus, number>>>({});
const total = ref(0);
const page = ref(1);
const limit = ref(25);
const status = ref<OrderStatus | ''>((route.query.status as OrderStatus) || '');
const slipStatus = ref(String(route.query.slipStatus ?? ''));
const loading = ref(false);
const error = ref('');

const chip = (active: boolean) => [
  'shrink-0 px-3 h-8 rounded-full border text-xs font-semibold whitespace-nowrap',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [res, c] = await Promise.all([
      orderRepository.getOrders({ search: search.value, status: status.value || undefined, slipStatus: slipStatus.value || undefined, page: page.value, limit: limit.value }),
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
const setFilter = (s: OrderStatus | '', slip: string) => {
  status.value = s;
  slipStatus.value = slip;
  page.value = 1;
  router.replace({ query: { status: s || undefined, slipStatus: slip || undefined } });
  void load();
};
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

onMounted(load);
</script>
