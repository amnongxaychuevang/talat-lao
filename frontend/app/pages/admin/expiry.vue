<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search, look-ahead and Excel on the left (same layout as the other lists) -->
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="input" :placeholder="$t('expiry.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="days" class="input-field w-auto" :aria-label="$t('expiry.window')" @change="reload">
        <option v-for="d in EXPIRY_WINDOWS" :key="d" :value="d">{{ $t('expiry.within', { days: d }) }}</option>
        <option value="all">{{ $t('expiry.all_lots') }}</option>
      </select>
      <ExportButtons path="/products/expiry/export" :filters="{ search, days }" :file-name="`expiry-${shopToday()}`" />
      <span v-if="summary" class="flex flex-wrap gap-2 text-sm">
        <span v-if="summary.expired" class="badge-danger tnum">{{ $t('expiry.expired_count', { count: summary.expired }) }}</span>
        <span v-if="summary.soon" class="badge-warning tnum">{{ $t('expiry.soon_count', { count: summary.soon, days: summary.warnDays }) }}</span>
      </span>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <!-- No product tracks expiry yet: say how to turn it on -->
      <EmptyState v-else-if="!tracking" icon="alert" :message="$t('expiry.not_tracking')" />
      <EmptyState v-else-if="!rows.length" icon="check" :message="$t('expiry.none_within')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th v-if="anyBrand">{{ $t('product.brand') }}</th>
              <th>{{ $t('expiry.lot') }}</th>
              <th>{{ $t('expiry.date') }}</th>
              <th class="text-right">{{ $t('expiry.days_left') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
              <th>{{ $t('product.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="`${r.productId}-${r.expiryDate}-${r.lotNo}`">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="font-mono text-xs">{{ r.sku }}</td>
              <td class="font-medium">{{ productLabel(r) }}</td>
              <td v-if="anyBrand" :class="r.brand ? '' : 'text-ink-subtle'">{{ r.brand || '—' }}</td>
              <td :class="['font-mono text-xs', r.lotNo ? '' : 'text-ink-subtle']">{{ r.lotNo || '—' }}</td>
              <td class="tnum whitespace-nowrap">{{ r.expiryDate ? f.date(r.expiryDate) : '—' }}</td>
              <td :class="['text-right tnum font-semibold', r.state === 'expired' ? 'text-danger' : r.state === 'soon' ? 'text-warning' : '']">
                {{ r.daysLeft === null ? '—' : f.number(r.daysLeft) }}
              </td>
              <td class="text-right tnum">{{ f.number(r.qty) }}</td>
              <td><span :class="STATE_BADGE[r.state]">{{ $t(`expiry.state.${r.state}`) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="rows.length" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <p class="text-xs text-ink-subtle">{{ $t('expiry.how_it_works') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import ExportButtons from '../../components/admin/ExportButtons.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { EXPIRY_WINDOWS, type ExpiryRow, type ExpiryState, type ExpirySummary } from '../../domain/models/Expiry';
import { shopToday, useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';
import { useProductLabel } from '../../composables/useProductLabel';

const productLabel = useProductLabel();
definePageMeta({ layout: 'admin' });

const STATE_BADGE: Record<ExpiryState, string> = {
  expired: 'badge-danger', soon: 'badge-warning', ok: 'badge-success', unknown: 'badge-neutral',
};

const f = useFormat();
const rows = ref<ExpiryRow[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const days = ref<number | 'all'>(60);
const tracking = ref(true);
const summary = ref<ExpirySummary | null>(null);
const loading = ref(false);
const error = ref('');
const anyBrand = computed(() => rows.value.some((r) => r.brand));

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getExpiry({ search: search.value, days: days.value, page: page.value, limit: limit.value });
    rows.value = res.rows;
    total.value = res.total;
    tracking.value = res.tracking;
    summary.value = res.summary;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const { input, search, onInput, clear } = useSearch(reload);
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };
watch(limit, reload);

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['product','stock_import','stock_adjustment'], () => void load());
onOrderActivity(() => void load());
</script>
