<template>
  <div class="flex flex-col gap-5 page-enter print-document">
    <!-- Title and date range only on paper; on screen the toolbar sits on the left like the other pages -->
    <PageHeader class="hidden print:flex" :title="$t('nav.reports')" :subtitle="$t('report.range', { from: f.date(range.from), to: f.date(range.to) })" />
    <div class="flex items-center gap-2 overflow-x-auto scrollbar-none print:hidden">
      <SearchInput v-if="active === 'stock'" v-model="stockInput" class="min-w-[12rem] flex-1 sm:max-w-xs" :placeholder="$t('product.search_placeholder')" @input="onStockInput" @clear="clearStock" />
      <DateRangeBar v-else :from="range.from" :to="range.to" @change="setRange" />
      <ExportButtons class="shrink-0" :path="exportTarget.path" :filters="exportTarget.filters" :file-name="exportTarget.file" printable />
    </div>

    <div class="flex gap-1 border-b border-line overflow-x-auto" role="tablist">
      <button
        v-for="tab in TABS"
        :key="tab"
        type="button"
        role="tab"
        :aria-selected="active === tab"
        :class="['px-4 py-2 text-sm font-semibold border-b-2 -mb-px whitespace-nowrap', active === tab ? 'border-primary text-primary-ink' : 'border-transparent text-ink-muted hover:text-ink']"
        @click="open(tab)"
      >{{ $t(`report.tab_${tab}`) }}</button>
    </div>

    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />

    <!-- Profit & loss -->
    <template v-else-if="active === 'summary' && summary">
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard :label="$t('report.net_sales')" :value="f.money(summary.netSales)" icon="chart" />
        <StatCard :label="$t('report.gross_profit')" :value="f.money(summary.grossProfit)" :hint="`${$t('report.gross_margin')} ${f.percent(summary.grossMargin)}`" icon="wallet" tone="success" />
        <StatCard :label="$t('report.net_profit')" :value="f.money(summary.netProfit)" icon="wallet" :tone="summary.netProfit < 0 ? 'danger' : 'success'" />
        <StatCard :label="$t('report.cash_balance')" :value="f.money(summary.cashBalance)" icon="bank" :tone="summary.cashBalance < 0 ? 'danger' : 'primary'" />
        <StatCard :label="$t('report.orders')" :value="f.number(summary.orderCount)" icon="receipt" />
        <StatCard :label="$t('report.aov')" :value="f.money(summary.averageOrderValue)" icon="receipt" />
        <StatCard :label="$t('report.buyers')" :value="f.number(summary.buyingCustomers)" :hint="$t('report.customers_total', { count: summary.totalCustomers })" icon="users" />
        <StatCard :label="$t('report.stock_value')" :value="f.money(summary.stockValue)" :hint="$t('report.pieces', { count: summary.stockPieces })" icon="box" />
      </section>

      <section class="panel max-w-2xl">
        <h2 class="px-5 py-3 border-b border-line font-bold">{{ $t('report.pnl') }}</h2>
        <dl class="px-5 py-4 text-sm space-y-2 tnum">
          <div class="flex justify-between"><dt>{{ $t('report.gross_sales') }}</dt><dd>{{ f.money(summary.netSales + summary.discount) }}</dd></div>
          <div class="flex justify-between text-ink-muted"><dt>− {{ $t('order.discount') }}</dt><dd>{{ f.money(summary.discount) }}</dd></div>
          <div class="flex justify-between font-semibold border-t border-line pt-2"><dt>{{ $t('report.net_sales') }}</dt><dd>{{ f.money(summary.netSales) }}</dd></div>
          <div class="flex justify-between text-ink-muted"><dt>− {{ $t('report.cogs') }}</dt><dd>{{ f.money(summary.costOfGoods) }}</dd></div>
          <div class="flex justify-between font-semibold border-t border-line pt-2"><dt>{{ $t('report.gross_profit') }} ({{ f.percent(summary.grossMargin) }})</dt><dd>{{ f.money(summary.grossProfit) }}</dd></div>
          <div class="flex justify-between text-ink-muted"><dt>− {{ $t('report.expenses') }}</dt><dd>{{ f.money(summary.expenses) }}</dd></div>
          <div v-if="summary.stockWriteOff" class="flex justify-between text-ink-muted"><dt>− {{ $t('report.stock_write_off') }}</dt><dd>{{ f.money(summary.stockWriteOff) }}</dd></div>
          <div :class="['flex justify-between text-base font-bold border-t border-line pt-2', summary.netProfit < 0 ? 'text-danger' : 'text-success']"><dt>{{ $t('report.net_profit') }}</dt><dd>{{ f.money(summary.netProfit) }}</dd></div>
          <div class="flex justify-between text-xs text-ink-subtle pt-2"><dt>{{ $t('report.shipping_collected') }}</dt><dd>{{ f.money(summary.shippingCollected) }}</dd></div>
          <div class="flex justify-between text-xs text-ink-subtle"><dt>{{ $t('report.money_received') }}</dt><dd>{{ f.money(summary.moneyReceived) }}</dd></div>
        </dl>
      </section>
    </template>

    <!-- Day by day -->
    <section v-else-if="active === 'daily'" class="panel overflow-hidden">
      <div class="px-5 pt-4 pb-2 border-b border-line">
        <h2 class="text-sm font-bold">{{ $t('chart.daily_sales') }}</h2>
        <ColumnChart :points="dailyPoints" :title="$t('chart.daily_sales')" :format="f.money" />
      </div>
      <div class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead><tr><th>{{ $t('order.date') }}</th><th class="text-right">{{ $t('report.orders') }}</th><th class="text-right">{{ $t('report.net_sales') }}</th><th class="text-right">{{ $t('report.cogs') }}</th><th class="text-right">{{ $t('report.gross_profit') }}</th></tr></thead>
          <tbody>
            <tr v-for="d in [...days].reverse()" :key="d.day" :class="d.orders ? '' : 'text-ink-subtle'">
              <td class="tnum">{{ f.date(d.day) }}</td>
              <td class="text-right tnum">{{ d.orders }}</td>
              <td class="text-right tnum">{{ f.money(d.netSales) }}</td>
              <td class="text-right tnum">{{ f.money(d.costOfGoods) }}</td>
              <td :class="['text-right tnum font-semibold', d.grossProfit < 0 ? 'text-danger' : '']">{{ f.money(d.grossProfit) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t border-line font-bold">
              <td>{{ $t('checkout.total') }}</td>
              <td class="text-right tnum">{{ sumOf(days, 'orders') }}</td>
              <td class="text-right tnum">{{ f.money(sumOf(days, 'netSales')) }}</td>
              <td class="text-right tnum">{{ f.money(sumOf(days, 'costOfGoods')) }}</td>
              <td class="text-right tnum">{{ f.money(sumOf(days, 'grossProfit')) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    <!-- Best sellers -->
    <section v-else-if="active === 'products'" class="panel overflow-hidden">
      <EmptyState v-if="!top.length" />
      <div v-else class="px-5 py-4 border-b border-line">
        <h2 class="text-sm font-bold mb-3">{{ $t('chart.top_sales') }}</h2>
        <BarList :rows="[...top].sort((x, y) => y.sales - x.sales).slice(0, 10).map((p) => ({ key: String(p.productId), label: `${p.sku} · ${productLabel(p)}`, value: p.sales }))" :title="$t('chart.top_sales')" :format="f.money" />
      </div>
      <div v-if="top.length" class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead><tr><th class="w-12">#</th><th>{{ $t('product.sku') }}</th><th>{{ $t('product.name') }}</th><th class="text-right">{{ $t('order.qty') }}</th><th class="text-right">{{ $t('report.net_sales') }}</th><th class="text-right">{{ $t('report.cogs') }}</th><th class="text-right">{{ $t('report.gross_profit') }}</th></tr></thead>
          <tbody>
            <tr v-for="p in top" :key="p.productId">
              <td class="tnum text-ink-subtle">{{ p.rank }}</td>
              <td class="font-mono text-xs">{{ p.sku }}</td>
              <td>{{ productLabel(p) }}</td>
              <td class="text-right tnum">{{ f.number(p.qty) }}</td>
              <td class="text-right tnum">{{ f.money(p.sales) }}</td>
              <td class="text-right tnum text-ink-muted">{{ f.money(p.cost) }}</td>
              <td :class="['text-right tnum font-semibold', p.profit < 0 ? 'text-danger' : 'text-success']">{{ f.money(p.profit) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Stock value: cost × quantity -->
    <template v-else-if="active === 'stock' && stock">
      <div class="flex flex-wrap gap-4 text-sm">
        <span>{{ $t('report.stock_value') }}: <strong class="tnum">{{ f.money(stock.stockValue) }}</strong></span>
        <span>{{ $t('report.pieces', { count: stock.stockPieces }) }}</span>
        <span>{{ $t('report.sku_count', { count: stock.skuCount }) }}</span>
      </div>
      <section class="panel overflow-hidden">
        <div class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead><tr><th class="w-12">#</th><th>{{ $t('product.sku') }}</th><th>{{ $t('product.name') }}</th><th>{{ $t('product.category') }}</th><th class="text-right">{{ $t('product.stock') }}</th><th class="text-right">{{ $t('product.cost') }}</th><th class="text-right">{{ $t('report.stock_value') }}</th></tr></thead>
            <tbody>
              <tr v-for="(s, i) in stock.items" :key="s.productId">
                <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
                <td class="font-mono text-xs">{{ s.sku }}</td>
                <td>{{ productLabel(s) }}</td>
                <td class="text-ink-muted">{{ ($i18n.locale === 'en' && s.categoryEn) || s.category || '—' }}</td>
                <td :class="['text-right tnum', s.stockQty <= 0 ? 'text-danger' : '']">{{ f.number(s.stockQty) }}</td>
                <td class="text-right tnum text-ink-muted">{{ f.money(s.costPrice) }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(s.stockValue) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- Expenses by category -->
    <section v-else-if="active === 'expenses' && expenses" class="panel max-w-2xl overflow-hidden">
      <div v-if="expenses.byCategory.length" class="px-5 py-4 border-b border-line">
        <h2 class="text-sm font-bold mb-3">{{ $t('chart.expenses_by_category') }}</h2>
        <BarList :rows="expenses.byCategory.map((e) => ({ key: e.category, label: $t(`expenseCategory.${e.category}`), value: e.total }))" :title="$t('chart.expenses_by_category')" :format="f.money" />
      </div>
      <table class="data-table w-full">
        <thead><tr><th>{{ $t('expense.category') }}</th><th class="text-right">{{ $t('expense.count') }}</th><th class="text-right">{{ $t('expense.amount') }}</th></tr></thead>
        <tbody>
          <tr v-for="row in expenses.byCategory" :key="row.category">
            <td>{{ $t(`expenseCategory.${row.category}`) }}</td>
            <td class="text-right tnum">{{ row.count }}</td>
            <td class="text-right tnum font-semibold">{{ f.money(row.total) }}</td>
          </tr>
          <tr v-if="!expenses.byCategory.length"><td colspan="3"><EmptyState compact /></td></tr>
        </tbody>
        <tfoot><tr class="border-t border-line font-bold"><td>{{ $t('checkout.total') }}</td><td /><td class="text-right tnum">{{ f.money(expenses.total) }}</td></tr></tfoot>
      </table>
    </section>
  </div>
</template>

<script setup lang="ts">
import ExportButtons from '../../components/admin/ExportButtons.vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ColumnChart, { type ColumnPoint } from '../../components/charts/ColumnChart.vue';
import BarList from '../../components/charts/BarList.vue';
import { useI18n } from 'vue-i18n';
import DateRangeBar from '../../components/admin/DateRangeBar.vue';
import { reportRepository } from '../../infrastructure/api/ReportRepository';
import type { DailyRow, ExpenseReport, SalesSummary, StockReport, TopProduct } from '../../domain/models/Report';
import { shopToday, useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';
import { useProductLabel } from '../../composables/useProductLabel';

const productLabel = useProductLabel();
definePageMeta({ layout: 'admin' });

type Tab = 'summary' | 'daily' | 'products' | 'stock' | 'expenses';
const TABS: Tab[] = ['summary', 'daily', 'products', 'stock', 'expenses'];

const { t } = useI18n();
const f = useFormat();
const today = shopToday();
// The open tab and the dates live in the URL (?tab=daily&from=…&to=…): a refresh keeps them,
// a link opens the same report, and the browser's back button goes to the previous tab.
const route = useRoute();
const router = useRouter();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const fromQuery = () => {
  const q = route.query;
  const tab = TABS.includes(q.tab as Tab) ? (q.tab as Tab) : 'summary';
  const from = typeof q.from === 'string' && DAY.test(q.from) ? q.from : `${today.slice(0, 7)}-01`;
  const to = typeof q.to === 'string' && DAY.test(q.to) ? q.to : today;
  return { tab, from, to };
};
const initial = fromQuery();
const range = reactive({ from: initial.from, to: initial.to });
const active = ref<Tab>(initial.tab);
const loading = ref(false);
const error = ref('');

const summary = ref<SalesSummary | null>(null);
const days = ref<DailyRow[]>([]);
const top = ref<TopProduct[]>([]);
const stock = ref<StockReport | null>(null);
const expenses = ref<ExpenseReport | null>(null);

// One column per day; the tooltip adds profit and order count.
const dailyPoints = computed<ColumnPoint[]>(() => days.value.map((d) => ({
  key: d.day,
  label: f.shortDate(d.day),
  value: d.netSales,
  details: [
    { label: t('report.gross_profit'), value: f.money(d.grossProfit) },
    { label: t('report.orders'), value: f.number(d.orders) },
  ],
})));

const sumOf = (rows: DailyRow[], key: keyof Omit<DailyRow, 'day'>) => rows.reduce((t, r) => t + r[key], 0);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const r = { from: range.from, to: range.to };
    if (active.value === 'summary') summary.value = (await reportRepository.getSummary(r)).summary;
    else if (active.value === 'daily') days.value = await reportRepository.getDaily(r);
    else if (active.value === 'products') top.value = await reportRepository.getTopProducts(r);
    else if (active.value === 'stock') stock.value = await reportRepository.getStock(stockSearch.value);
    else expenses.value = await reportRepository.getExpenses(r);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const { input: stockInput, search: stockSearch, onInput: onStockInput, clear: clearStock } = useSearch(load);

// The Excel file for whichever tab is open, with the same dates/search.
const EXPORTS: Record<Tab, { path: string; file: string }> = {
  summary: { path: '/reports/summary/export', file: 'profit-loss' },
  daily: { path: '/reports/daily/export', file: 'daily-sales' },
  products: { path: '/reports/top-products/export', file: 'best-sellers' },
  stock: { path: '/reports/stock/export', file: 'stock-value' },
  expenses: { path: '/reports/expenses/export', file: 'expenses-by-category' },
};
const exportTarget = computed(() => {
  const target = EXPORTS[active.value];
  return active.value === 'stock'
    ? { path: target.path, filters: { search: stockSearch.value }, file: `${target.file}-${shopToday()}` }
    : { path: target.path, filters: { from: range.from, to: range.to }, file: `${target.file}-${range.from}-${range.to}` };
});
// Changing tab or dates writes the URL; the URL (also back/forward) drives what is shown.
const goTo = (next: { tab?: Tab; from?: string; to?: string }) => {
  const q = { tab: next.tab ?? active.value, from: next.from ?? range.from, to: next.to ?? range.to };
  void router.push({ query: { ...route.query, ...q } });
};
const open = (tab: Tab) => goTo({ tab });
const setRange = (r: { from: string; to: string }) => goTo(r);
watch(() => route.query, () => {
  const q = fromQuery();
  if (q.tab === active.value && q.from === range.from && q.to === range.to) return;
  active.value = q.tab;
  Object.assign(range, { from: q.from, to: q.to });
  void load();
});

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['expense','cash_adjustment','stock_import','stock_adjustment'], () => void load());
onOrderActivity(() => void load());
</script>
