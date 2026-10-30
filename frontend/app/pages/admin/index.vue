<template>
  <div class="flex flex-col gap-4 page-enter">
    <div v-if="dash" class="flex items-center justify-end gap-2 text-xs text-ink-subtle -mb-1">
      <span class="tnum">{{ $t('dashboard.updated_at', { time: f.time(dash.generatedAt) }) }}</span>
      <span class="live-pill bg-success-soft text-success"><span class="glow-dot bg-success" />{{ $t('dashboard.live') }}</span>
    </div>

    <LoadingSpinner v-if="!dash && !error" />
    <ErrorState v-else-if="error && !dash" class="panel" :message="error" retry @retry="load" />
    <template v-else-if="dash">
      <!-- Admin: live money -->
      <template v-if="dash.today && dash.month">
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard :label="$t('dashboard.today_sales')" :value="f.money(dash.today.netSales)" :hint="$t('dashboard.orders_count', { count: dash.today.orderCount })" icon="chart" />
          <StatCard :label="$t('dashboard.today_profit')" :value="f.money(dash.today.grossProfit)" :hint="f.percent(dash.today.grossMargin)" icon="wallet" tone="success" />
          <StatCard :label="$t('dashboard.month_sales')" :value="f.money(dash.month.netSales)" :hint="$t('dashboard.orders_count', { count: dash.month.orderCount })" icon="chart" />
          <StatCard :label="$t('dashboard.month_profit')" :value="f.money(dash.month.grossProfit)" :hint="`${$t('report.net_profit')} ${f.money(dash.month.netProfit)}`" icon="wallet" tone="success" />
          <StatCard :label="$t('report.stock_value')" :value="f.money(dash.month.stockValue)" :hint="$t('report.pieces', { count: dash.month.stockPieces })" icon="box" />
          <StatCard :label="$t('report.cash_balance')" :value="f.money(dash.month.cashBalance)" icon="bank" :tone="dash.month.cashBalance < 0 ? 'danger' : 'primary'" />
          <StatCard :label="$t('report.aov')" :value="f.money(dash.month.averageOrderValue)" icon="receipt" />
          <StatCard :label="$t('report.buyers')" :value="f.number(dash.month.buyingCustomers)" :hint="$t('report.new_customers', { count: dash.month.newCustomers })" icon="users" />
        </section>
      </template>

      <!-- Admin: sales and profit over the chosen days -->
      <section v-if="dash.today" class="panel px-4 pt-3 pb-2">
        <header class="flex flex-wrap items-start justify-between gap-3 mb-1">
          <div>
            <h2 class="text-sm font-bold">{{ $t('chart.sales_trend') }}</h2>
            <p class="text-xs text-ink-subtle tnum">
              {{ $t('report.net_sales') }} {{ f.money(rangeTotal.sales) }} · {{ $t('report.gross_profit') }} {{ f.money(rangeTotal.profit) }} · {{ $t('dashboard.orders_count', { count: rangeTotal.orders }) }}
            </p>
          </div>
          <div class="inline-flex rounded border border-line-strong p-0.5" role="group" :aria-label="$t('chart.sales_trend')">
            <button
              v-for="n in RANGES"
              :key="n"
              type="button"
              :class="['px-3 h-7 rounded-sm text-xs font-semibold tnum', rangeDays === n ? 'bg-primary text-white' : 'text-ink-muted hover:bg-surface-2']"
              :aria-pressed="rangeDays === n"
              @click="rangeDays = n"
            >{{ $t('chart.days', { count: n }) }}</button>
          </div>
        </header>
        <TrendChart
          v-if="days.length"
          :points="trendPoints"
          :series-labels="[$t('report.net_sales'), $t('report.gross_profit')]"
          :title="$t('chart.sales_trend')"
          :format="f.money"
          :height="200"
        />
        <LoadingSpinner v-else />
      </section>

      <div class="grid gap-3 lg:grid-cols-2">
        <!-- Orders by status -->
        <section class="panel px-4 py-3">
          <h2 class="text-sm font-bold mb-2">{{ $t('dashboard.orders_by_status') }}</h2>
          <!-- One row per status: a bar for its share, the count at the end; each opens that list -->
          <ul class="flex flex-col gap-1">
            <li v-for="s in ORDER_STATUSES" :key="s">
              <NuxtLink :to="{ path: '/admin/orders', query: { status: s } }" class="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 px-2 py-1 rounded hover:bg-surface-2">
                <StatusBadge :status="s" class="justify-self-start" />
                <span class="h-2 rounded-r bg-surface-2">
                  <span class="block h-2 rounded-r bg-primary" :style="{ width: `${statusShare(s)}%` }" />
                </span>
                <span class="text-sm font-bold tnum text-right">{{ dash.ordersByStatus[s] ?? 0 }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Waiting for someone -->
        <section class="panel px-4 py-3">
          <h2 class="text-sm font-bold mb-2">{{ $t('dashboard.to_do') }}</h2>
          <ul class="flex flex-col gap-1.5 text-sm">
            <li><NuxtLink to="/admin/orders?slipStatus=pending_review" class="todo-row"><span>{{ $t('dashboard.slips_to_check') }}</span><span class="badge-warning tnum">{{ dash.pending.slipsToCheck }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/stock-imports?status=pending" class="todo-row"><span>{{ $t('dashboard.imports_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.stockImports }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/stock-adjustments?status=pending" class="todo-row"><span>{{ $t('dashboard.adjustments_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.stockAdjustments }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/expenses?status=pending" class="todo-row"><span>{{ $t('dashboard.expenses_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.expenses }}</span></NuxtLink></li>
          </ul>
        </section>

        <!-- Low stock -->
        <section class="panel overflow-hidden">
          <header class="px-4 py-2.5 border-b border-line flex items-center justify-between gap-3">
            <h2 class="text-sm font-bold">{{ $t('dashboard.low_stock', { count: dash.lowStockAt }) }} <span v-if="dash.lowStockCount" class="badge-danger tnum">{{ dash.lowStockCount }}</span></h2>
            <NuxtLink v-if="dash.lowStockCount" to="/admin/products?lowStock=1" class="text-sm font-semibold text-primary-ink hover:underline">{{ $t('dashboard.see_all') }}</NuxtLink>
          </header>
          <EmptyState v-if="!dash.lowStock.length" compact icon="check" :message="$t('dashboard.no_low_stock')" />
          <table v-else class="data-table w-full">
            <tbody>
              <tr v-for="p in dash.lowStock" :key="p.productId">
                <td class="font-mono text-xs">{{ p.sku }}</td>
                <td>{{ p.name }}</td>
                <td class="text-right"><span :class="p.stockQty > 0 ? 'badge-warning' : 'badge-danger'">{{ p.stockQty }}</span></td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Admin: best sellers this month -->
        <section v-if="dash.topProducts" class="panel overflow-hidden">
          <h2 class="px-4 py-2.5 border-b border-line text-sm font-bold">{{ $t('dashboard.top_products') }}</h2>
          <EmptyState v-if="!dash.topProducts.length" compact />
          <BarList
            v-else
            class="px-4 py-3"
            :rows="dash.topProducts.map((p) => ({ key: String(p.productId), label: p.name, hint: `${p.sku} · ${$t('report.pieces', { count: f.number(p.qty) })}`, value: p.sales }))"
            :title="$t('dashboard.top_products')"
            :format="f.money"
          />
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onOrderActivity } from '../../composables/useOrderAlerts';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TrendChart, { type TrendPoint } from '../../components/charts/TrendChart.vue';
import BarList from '../../components/charts/BarList.vue';
import { reportRepository } from '../../infrastructure/api/ReportRepository';
import type { DailyRow, Dashboard } from '../../domain/models/Report';
import { ORDER_STATUSES } from '../../domain/models/Order';
import { shopToday, useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

// New orders/slips while the page is open show up without a reload.
onOrderActivity(() => void load());

const f = useFormat();
const dash = ref<Dashboard | null>(null);
const error = ref('');

const { t } = useI18n();
const RANGES = [7, 14, 30] as const;
const rangeDays = ref<(typeof RANGES)[number]>(14);
const days = ref<DailyRow[]>([]);
const trendPoints = computed<TrendPoint[]>(() => days.value.map((d) => ({
  key: d.day,
  label: f.shortDate(d.day),
  values: [d.netSales, d.grossProfit],
  details: [{ label: t('report.orders'), value: f.number(d.orders) }],
})));
const rangeTotal = computed(() => days.value.reduce(
  (sum, d) => ({ sales: sum.sales + d.netSales, profit: sum.profit + d.grossProfit, orders: sum.orders + d.orders }),
  { sales: 0, profit: 0, orders: 0 },
));

// Share of all orders, for the bar beside each status.
const statusShare = (s: string) => {
  const counts = Object.values(dash.value?.ordersByStatus ?? {}) as number[];
  const most = Math.max(0, ...counts);
  return most > 0 ? ((dash.value?.ordersByStatus[s as keyof typeof dash.value.ordersByStatus] ?? 0) / most) * 100 : 0;
};

const loadDays = async () => {
  const today = shopToday();
  const from = new Date(`${today}T12:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (rangeDays.value - 1));
  days.value = await reportRepository.getDaily({ from: from.toISOString().slice(0, 10), to: today });
};
watch(rangeDays, () => { days.value = []; void loadDays().catch((err) => { error.value = getErrorMessage(err); }); });

const load = async () => {
  try {
    dash.value = await reportRepository.getDashboard();
    // Money is admin only: the dashboard carries "today" only for admin.
    if (dash.value.today) await loadDays();
    error.value = '';
  } catch (err) {
    error.value = getErrorMessage(err);
  }
};

// Sales and profit update while the page is open.
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  void load();
  timer = setInterval(load, 30_000);
});
onBeforeUnmount(() => timer && clearInterval(timer));
</script>

<style scoped lang="postcss">
.todo-row {
  @apply flex items-center justify-between px-3 py-1.5 rounded border border-line hover:bg-surface-2;
}
</style>
