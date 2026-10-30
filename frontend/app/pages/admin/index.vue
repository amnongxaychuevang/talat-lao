<template>
  <div class="flex flex-col gap-6 page-enter">
    <PageHeader :title="$t('dashboard.title')" :subtitle="dash ? $t('dashboard.updated_at', { time: f.time(dash.generatedAt) }) : ''">
      <span class="live-pill bg-success-soft text-success"><span class="glow-dot bg-success" />{{ $t('dashboard.live') }}</span>
    </PageHeader>

    <LoadingSpinner v-if="!dash && !error" />
    <p v-else-if="error && !dash" class="panel p-6 text-center text-danger">{{ error }}</p>
    <template v-else-if="dash">
      <!-- Admin: live money -->
      <template v-if="dash.today && dash.month">
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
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

      <!-- Admin: sales over the last 14 days -->
      <section v-if="days.length" class="panel px-5 pt-4 pb-2">
        <h2 class="text-sm font-bold">{{ $t('chart.last_14_days') }}</h2>
        <ColumnChart :points="dailyPoints" :title="$t('chart.last_14_days')" :format="f.money" :height="180" />
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <!-- Orders by status -->
        <section class="panel p-5">
          <h2 class="font-bold mb-3">{{ $t('dashboard.orders_by_status') }}</h2>
          <ul class="grid grid-cols-2 gap-2">
            <li v-for="s in ORDER_STATUSES" :key="s">
              <NuxtLink :to="{ path: '/admin/orders', query: { status: s } }" class="flex items-center justify-between px-3 py-2 rounded border border-line hover:bg-surface-2">
                <StatusBadge :status="s" />
                <span class="font-bold tnum">{{ dash.ordersByStatus[s] ?? 0 }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Waiting for someone -->
        <section class="panel p-5">
          <h2 class="font-bold mb-3">{{ $t('dashboard.to_do') }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            <li><NuxtLink to="/admin/orders?slipStatus=pending_review" class="todo-row"><span>{{ $t('dashboard.slips_to_check') }}</span><span class="badge-warning tnum">{{ dash.pending.slipsToCheck }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/stock-imports?status=pending" class="todo-row"><span>{{ $t('dashboard.imports_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.stockImports }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/stock-adjustments?status=pending" class="todo-row"><span>{{ $t('dashboard.adjustments_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.stockAdjustments }}</span></NuxtLink></li>
            <li><NuxtLink to="/admin/expenses?status=pending" class="todo-row"><span>{{ $t('dashboard.expenses_to_approve') }}</span><span class="badge-warning tnum">{{ dash.pending.expenses }}</span></NuxtLink></li>
          </ul>
        </section>

        <!-- Low stock -->
        <section class="panel overflow-hidden">
          <header class="px-5 py-3 border-b border-line flex items-center justify-between gap-3">
            <h2 class="font-bold">{{ $t('dashboard.low_stock', { count: dash.lowStockAt }) }} <span v-if="dash.lowStockCount" class="badge-danger tnum">{{ dash.lowStockCount }}</span></h2>
            <NuxtLink v-if="dash.lowStockCount" to="/admin/products?lowStock=1" class="text-sm font-semibold text-primary-ink hover:underline">{{ $t('dashboard.see_all') }}</NuxtLink>
          </header>
          <p v-if="!dash.lowStock.length" class="px-5 py-6 text-sm text-ink-subtle">{{ $t('dashboard.no_low_stock') }}</p>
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
          <h2 class="px-5 py-3 border-b border-line font-bold">{{ $t('dashboard.top_products') }}</h2>
          <p v-if="!dash.topProducts.length" class="px-5 py-6 text-sm text-ink-subtle">{{ $t('common.no_data') }}</p>
          <table v-else class="data-table w-full">
            <tbody>
              <tr v-for="p in dash.topProducts" :key="p.productId">
                <td class="tnum text-ink-subtle w-8">{{ p.rank }}</td>
                <td>{{ p.name }}</td>
                <td class="text-right tnum">{{ f.number(p.qty) }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(p.sales) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onOrderActivity } from '../../composables/useOrderAlerts';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ColumnChart, { type ColumnPoint } from '../../components/charts/ColumnChart.vue';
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
const days = ref<DailyRow[]>([]);
const dailyPoints = computed<ColumnPoint[]>(() => days.value.map((d) => ({
  key: d.day,
  label: f.shortDate(d.day),
  value: d.netSales,
  details: [
    { label: t('report.gross_profit'), value: f.money(d.grossProfit) },
    { label: t('report.orders'), value: f.number(d.orders) },
  ],
})));

const load = async () => {
  try {
    dash.value = await reportRepository.getDashboard();
    // Money is admin only: the dashboard carries "today" only for admin.
    if (dash.value.today) {
      const today = shopToday();
      const from = new Date(`${today}T12:00:00Z`);
      from.setUTCDate(from.getUTCDate() - 13);
      days.value = await reportRepository.getDaily({ from: from.toISOString().slice(0, 10), to: today });
    }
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
  @apply flex items-center justify-between px-3 py-2 rounded border border-line hover:bg-surface-2;
}
</style>
