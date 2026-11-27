<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Pick a product (search or scan), then a date range; Excel on the right -->
    <div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
      <div class="w-full lg:w-80 shrink-0"><ProductPicker :placeholder="$t('stockCard.pick')" @pick="choose($event.productId)" /></div>
      <div class="flex items-end gap-2 overflow-x-auto scrollbar-none lg:overflow-visible lg:flex-1">
        <label class="flex flex-col gap-1 text-xs font-semibold text-ink-muted shrink-0">{{ $t('stockCard.from') }}<DateInput v-model="from" input-class="w-auto" @change="reload" /></label>
        <label class="flex flex-col gap-1 text-xs font-semibold text-ink-muted shrink-0">{{ $t('stockCard.to') }}<DateInput v-model="to" input-class="w-auto" @change="reload" /></label>
        <ExportButtons v-if="card && authStore.isAdmin" class="shrink-0 ml-auto" :path="`/products/${card.product.productId}/stock-card/export`" :filters="range" :file-name="`stock-card-${card.product.sku}`" />
      </div>
    </div>

    <EmptyState v-if="!productId" class="panel" icon="list" :message="$t('stockCard.choose')" />
    <template v-else>
      <LoadingSpinner v-if="loading && !card" />
      <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
      <template v-else-if="card">
        <section class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div class="panel p-4 col-span-2">
            <p class="font-mono text-xs text-ink-subtle">{{ card.product.sku }}</p>
            <p class="font-bold">{{ [card.product.name, card.product.color, card.product.size].filter(Boolean).join(' · ') }}</p>
          </div>
          <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('stockCard.in_out') }}</p><p class="font-bold tnum"><span class="text-success">+{{ f.number(card.totals.in) }}</span> / <span class="text-danger">−{{ f.number(card.totals.out) }}</span></p></div>
          <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('stockCard.now') }}</p><p class="text-xl font-extrabold tnum">{{ f.number(card.product.stockQty) }}</p></div>
        </section>

        <section class="panel overflow-hidden">
          <EmptyState v-if="!card.movements.length" :message="$t('stockCard.none')" />
          <div v-else class="overflow-x-auto">
            <table class="data-table w-full min-w-max">
              <thead>
                <tr>
                  <th class="w-12">#</th>
                  <th>{{ $t('order.date') }}</th>
                  <th>{{ $t('stockCard.what') }}</th>
                  <th>{{ $t('stockCard.doc') }}</th>
                  <th class="text-right">{{ $t('stockCard.in') }}</th>
                  <th class="text-right">{{ $t('stockCard.out') }}</th>
                  <th class="text-right">{{ $t('stockCard.balance') }}</th>
                  <th>{{ $t('stockCard.by') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(m, i) in card.movements" :key="m.movementId">
                  <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
                  <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(m.createdAt) }}</td>
                  <td><span :class="REASON_TONE[m.reason]">{{ $t(`stockCard.reason_${m.reason}`) }}</span></td>
                  <td class="font-mono text-xs">
                    <NuxtLink v-if="m.docNo && isOrderNo(m.docNo)" :to="{ path: '/admin/orders', query: { search: m.docNo } }" class="text-primary-ink hover:underline">{{ m.docNo }}</NuxtLink>
                    <span v-else>{{ m.docNo || '—' }}</span>
                  </td>
                  <td class="text-right tnum text-success font-semibold">{{ m.qtyChange > 0 ? f.number(m.qtyChange) : '' }}</td>
                  <td class="text-right tnum text-danger font-semibold">{{ m.qtyChange < 0 ? f.number(-m.qtyChange) : '' }}</td>
                  <td class="text-right tnum font-bold">{{ f.number(m.balanceAfter) }}</td>
                  <td class="text-xs text-ink-muted">{{ m.username || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <PaginationBar :current-page="page" :total-pages="Math.ceil(card.total / limit)" :total="card.total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
        </section>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import ExportButtons from '../../components/admin/ExportButtons.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { StockCard, StockMoveReason } from '../../domain/models/Stock';
import { useAuthStore } from '../../application/stores/auth';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const REASON_TONE: Record<StockMoveReason, string> = {
  opening: 'badge-neutral', sale: 'badge-info', order_edit: 'badge-neutral', cancel: 'badge-warning', order_delete: 'badge-warning',
  return: 'badge-success', import: 'badge-success', adjustment: 'badge-warning', manual: 'badge-neutral',
};

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const f = useFormat();
const productId = ref<number | null>(route.query.product ? Number(route.query.product) : null);
const from = ref('');
const to = ref('');
const card = ref<StockCard | null>(null);
const page = ref(1);
const limit = ref(50);
const loading = ref(false);
const error = ref('');

// Dates are whole shop days: "to" includes that day.
const range = computed(() => ({
  from: from.value ? new Date(`${from.value}T00:00:00+07:00`).toISOString() : undefined,
  to: to.value ? new Date(new Date(`${to.value}T00:00:00+07:00`).getTime() + 86_400_000).toISOString() : undefined,
}));
const isOrderNo = (doc: string) => /^SO/i.test(doc);

const load = async () => {
  if (!productId.value) return;
  loading.value = true;
  error.value = '';
  try {
    card.value = await catalogRepository.getStockCard(productId.value, { ...range.value, page: page.value, limit: limit.value });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; reload(); };
const choose = (id: number) => {
  productId.value = id;
  card.value = null;
  void router.replace({ query: { ...route.query, product: id } });
  reload();
};

onMounted(load);
onLiveWork(['stock_import', 'stock_adjustment', 'product'], () => void load());
onOrderActivity(() => void load());
</script>
