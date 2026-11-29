<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search, status filter and Excel on the left; new bill on the right -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('order.search_placeholder')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select
            :value="codPending ? 'cod' : slipStatus ? `slip:${slipStatus}` : status"
            class="input-field w-auto shrink-0"
            :aria-label="$t('product.status')"
            @change="onFilterChange"
          >
            <option value="">{{ $t('common.all') }}</option>
            <option value="slip:pending_review">{{ $t('dashboard.slips_to_check') }}</option>
            <option value="cod">{{ $t('cod.to_collect') }}</option>
            <option v-for="s in ORDER_STATUSES" :key="s" :value="s">{{ $t(`orderStatus.${s}`) }}</option>
          </select>
          <ExportButtons class="shrink-0" path="/orders/export" :filters="{ search, status, slipStatus }" :file-name="`orders-${shopToday()}`" />
          <NuxtLink to="/admin/pos" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto"><AppIcon name="plus" class="h-4 w-4" />{{ $t('nav.pos') }}</NuxtLink>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !orders.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!orders.length" :message="$t('order.none')" icon="receipt" />
      <!-- Phones: one card per bill (status and total in sight); wider screens: the full table -->
      <ul v-else class="md:hidden divide-y divide-line">
        <li v-for="o in orders" :key="o.orderId">
          <NuxtLink :to="`/admin/orders/${o.orderId}`" class="flex flex-col gap-1.5 px-4 py-3 active:bg-surface-2">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono font-semibold text-primary-ink truncate">{{ o.orderNo }}</span>
              <StatusBadge :status="o.status" />
            </div>
            <div class="flex items-center justify-between gap-2 text-sm">
              <span class="truncate">{{ o.recipientName }}<span v-if="o.contactPhone" class="text-ink-subtle tnum"> · {{ o.contactPhone }}</span></span>
              <span class="tnum font-semibold shrink-0">{{ f.money(o.totalAmount) }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
              <span class="tnum">{{ f.dateTime(o.createdAt) }}</span>
              <span>· {{ $t(o.channel === 'staff' ? 'order.channel_staff' : 'order.channel_online') }}</span>
              <span class="tnum">· {{ $t('order.qty') }} {{ o.totalQty }}</span>
              <span v-if="o.paymentMethod === 'cod'" :class="o.paidAt ? 'badge-success' : 'badge-warning'">{{ o.paidAt ? $t('cod.badge_paid') : $t('cod.badge') }}</span>
              <StatusBadge v-else-if="o.slipStatus && o.slipStatus !== 'none'" :status="o.slipStatus" group="slipStatus" />
            </div>
          </NuxtLink>
        </li>
      </ul>
      <div v-if="orders.length && !error" class="hidden md:block overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('order.order_no') }}</th>
              <th>{{ $t('order.channel') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('order.customer') }}</th>
              <th>{{ $t('auth.username') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
              <th class="text-right">{{ $t('checkout.total') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('order.profit') }}</th>
              <th>{{ $t('order.slip') }}</th>
              <th>{{ $t('order.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(o, i) in orders" :key="o.orderId" class="cursor-pointer" @click="router.push(`/admin/orders/${o.orderId}`)">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td>
                <NuxtLink :to="`/admin/orders/${o.orderId}`" class="font-mono font-semibold text-primary-ink" @click.stop>{{ o.orderNo }}</NuxtLink>
              </td>
              <td :class="o.channel === 'staff' ? '' : 'text-ink-subtle'">{{ $t(o.channel === 'staff' ? 'order.channel_staff' : 'order.channel_online') }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(o.createdAt) }}</td>
              <td class="max-w-[180px] truncate" :title="o.recipientName">{{ o.recipientName }}</td>
              <td :class="o.customer ? '' : 'text-ink-subtle'">{{ o.customer?.username ?? $t('order.guest') }}</td>
              <td class="tnum whitespace-nowrap">{{ o.contactPhone || '—' }}</td>
              <td class="text-right tnum">{{ o.totalQty }}</td>
              <td class="text-right tnum font-semibold">{{ f.money(o.totalAmount) }}</td>
              <td v-if="authStore.isAdmin" :class="['text-right tnum', (o.profit ?? 0) < 0 ? 'text-danger' : 'text-success']">{{ f.money(o.profit) }}</td>
              <td>
                <span v-if="o.paymentMethod === 'cod'" :class="o.paidAt ? 'badge-success' : 'badge-warning'">{{ o.paidAt ? $t('cod.badge_paid') : $t('cod.badge') }}</span>
                <StatusBadge v-else-if="o.slipStatus && o.slipStatus !== 'none'" :status="o.slipStatus" group="slipStatus" />
              </td>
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
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref<OrderStatus | ''>((route.query.status as OrderStatus) || '');
const slipStatus = ref(String(route.query.slipStatus ?? ''));
// Cash on delivery not handed over by the courier yet.
const codPending = ref(route.query.codPending === '1');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [res] = await Promise.all([
      orderRepository.getOrders({ search: search.value, status: status.value || undefined, slipStatus: slipStatus.value || undefined, codPending: codPending.value ? '1' : undefined, page: page.value, limit: limit.value }),
    ]);
    orders.value = res.orders;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const { input, search, onInput, clear } = useSearch(() => { page.value = 1; void load(); });
// Opened with ?search= (e.g. a bill number from the stock card): start with that search.
if (route.query.search) input.value = search.value = String(route.query.search);
const setFilter = (s: OrderStatus | '', slip: string, cod = false) => {
  status.value = s;
  slipStatus.value = slip;
  codPending.value = cod;
  page.value = 1;
  router.replace({ query: { status: s || undefined, slipStatus: slip || undefined, codPending: cod ? '1' : undefined } });
  void load();
};
// "slip:<status>" filters by slip, anything else is an order status.
const onFilterChange = (event: Event) => {
  const value = (event.target as HTMLSelectElement).value;
  if (value === 'cod') setFilter('', '', true);
  else if (value.startsWith('slip:')) setFilter('', value.slice(5));
  else setFilter(value as OrderStatus | '', '');
};
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

onMounted(load);
</script>
