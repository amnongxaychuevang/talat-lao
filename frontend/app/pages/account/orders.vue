<template>
  <div class="w-full max-w-6xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-1 sm:-mb-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('shop.my_orders')">
      <SearchInput v-model="input" :placeholder="$t('order.search_placeholder')" @input="onInput" @clear="clear" />
      <NuxtLink to="/account/disputes" class="btn-secondary h-9 shrink-0"><AppIcon name="flag" class="h-4 w-4" />{{ $t('dispute.my_title') }}</NuxtLink>
    </PageHeader>

    <PushOptIn hide-when-on />

    <!-- Delivered bills with lines still to rate: open the first one straight at its items -->
    <button v-if="toRate.length" type="button" class="panel px-4 py-3 flex items-center gap-3 text-left border-warning-line bg-warning-soft hover:border-warning" @click="openId = toRate[0]!.orderId">
      <AppIcon name="star" class="h-5 w-5 text-warning shrink-0" />
      <span class="flex-1 text-sm"><span class="font-semibold">{{ $t('reviews.to_rate', { count: toRateCount }) }}</span><span class="block text-xs text-ink-muted">{{ $t('reviews.to_rate_hint') }}</span></span>
    </button>

    <div class="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
      <button v-for="s in filters" :key="s || 'all'" type="button" :class="chip(status === s)" @click="setStatus(s)">
        {{ s ? $t(`orderStatus.${s}`) : $t('common.all') }}
      </button>
    </div>

    <LoadingSpinner v-if="loading && !orders.length" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <EmptyState v-else-if="!orders.length" class="panel" icon="receipt" :message="$t('order.none')">
      <NuxtLink to="/" class="btn-primary hidden md:inline-flex">{{ $t('shop.back_home') }}</NuxtLink>
    </EmptyState>
    <div v-else class="flex flex-col gap-3">
      <div v-for="o in orders" :key="o.orderId" class="contents">
        <CustomerOrderView v-if="openId === o.orderId" :order="o" invoice :upload="uploaderFor(o.orderId)" :cancel="cancelFor(o.orderId)" @updated="replace" />
        <button v-else type="button" class="panel px-4 sm:px-5 py-3 sm:py-3.5 flex flex-col gap-1.5 text-left hover:border-line-strong" @click="openId = o.orderId">
          <div class="flex flex-wrap items-center justify-between gap-2 w-full">
            <div class="flex items-center gap-2 min-w-0">
              <span v-if="o.shopName" class="inline-flex items-center gap-1 text-xs font-semibold text-primary-ink bg-primary-soft px-2 py-0.5 rounded-md truncate max-w-[11rem]">
                <AppIcon name="store" class="h-3 w-3 shrink-0" />
                <span class="truncate">{{ pick(o.shopName, o.shopNameEn) }}</span>
              </span>
              <span class="font-mono font-semibold text-sm">{{ o.orderNo }}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span v-if="o.status === 'pending_payment' && o.slipStatus === 'pending_review'" class="badge-info">{{ $t('slip.pending_review') }}</span>
              <StatusBadge v-else :status="o.status" />
              <span v-if="o.status === 'pending_payment' && o.slipStatus !== 'pending_review' && o.paymentMethod !== 'cod'" class="text-xs font-semibold text-primary-ink">
                {{ $t('order.upload_slip') }} →
              </span>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-subtle w-full">
            <span class="truncate max-w-[16rem] text-ink">
              {{ o.items[0] ? pick(o.items[0].name, o.items[0].nameEn) : '' }}<template v-if="o.items.length > 1"> +{{ o.items.length - 1 }}</template>
              <span class="text-ink-subtle"> · {{ $t('order.pieces', { count: o.totalQty }) }}</span>
            </span>
            <span class="flex items-center gap-3 ml-auto">
              <span>{{ f.dateTime(o.createdAt) }}</span>
              <span class="font-bold text-ink tnum">{{ f.money(o.totalAmount) }}</span>
            </span>
          </div>
        </button>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" @update:page="goTo" @update:page-size="setLimit" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import CustomerOrderView from '../../components/shop/CustomerOrderView.vue';
import PushOptIn from '../../components/shop/PushOptIn.vue';
import { useLiveOrders } from '../../composables/useLiveOrders';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import type { Order, OrderStatus } from '../../domain/models/Order';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';

const f = useFormat();
const { pick } = useLocalized();
const orders = ref<Order[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref<OrderStatus | ''>('');
const openId = ref<number | null>(null);
// Lines the customer may still rate (their delivered bills on this page).
const toRate = computed(() => orders.value.filter((o) => o.items.some((i) => i.canReview && !i.myReview)));
const toRateCount = computed(() => toRate.value.reduce((t, o) => t + o.items.filter((i) => i.canReview && !i.myReview).length, 0));
const loading = ref(false);
const error = ref('');

const filters: (OrderStatus | '')[] = ['', 'pending_payment', 'paid', 'confirmed', 'packed', 'shipped', 'cancelled'];
const chip = (active: boolean) => [
  'shrink-0 px-3 h-8 rounded-md border text-xs font-semibold',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await orderRepository.getMyOrders({ search: search.value, status: status.value || undefined, page: page.value, limit: limit.value });
    orders.value = res.orders;
    total.value = res.total;
    // Prioritize an unpaid order that still needs a slip upload.
    openId.value ??= (
      res.orders.find((o) => o.status === 'pending_payment' && o.slipStatus !== 'pending_review' && o.paymentMethod !== 'cod')
      ?? res.orders.find((o) => o.status === 'pending_payment')
    )?.orderId ?? null;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const { input, search, onInput, clear } = useSearch(() => { page.value = 1; void load(); });
const setStatus = (s: OrderStatus | '') => { status.value = s; page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; page.value = 1; void load(); };
const uploaderFor = (orderId: number) => (file: File) => orderRepository.uploadSlip(orderId, file);
const cancelFor = (orderId: number) => () => orderRepository.cancelMyOrder(orderId);
const replace = (order: Order) => {
  orders.value = orders.value.map((o) => (o.orderId === order.orderId ? order : o));
};

onMounted(load);
// The shop paid, shipped or cancelled a bill: show it without a refresh.
useLiveOrders(() => void load());
</script>
