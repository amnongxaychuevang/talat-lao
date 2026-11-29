<template>
  <div class="flex flex-col gap-3 page-enter">
    <LoadingSpinner v-if="!dash && !error" />
    <ErrorState v-else-if="error && !dash" class="panel" :message="error" retry @retry="load" />
    <template v-else-if="dash">
      <!-- Platform Admin Overview: marketplace-level KPIs and top shops -->
      <section v-if="authStore.isPlatformAdmin && !authStore.isSupportingShop && platformShops.length" class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <NuxtLink to="/admin/shops" class="stat-card hover:bg-surface-2/60 transition-colors">
          <p class="text-xs font-semibold text-ink-muted">{{ $t('platform_dashboard.all_shops') }}</p>
          <p class="text-base sm:text-lg font-bold text-ink tnum">{{ $t('platform_dashboard.shops_count', { count: platformShops.length }) }}</p>
          <p class="text-[11px] text-success">{{ $t('platform_dashboard.active_shops', { count: platformShops.filter((s) => s.isActive).length }) }}</p>
        </NuxtLink>
        <NuxtLink to="/admin/shops" class="stat-card hover:bg-surface-2/60 transition-colors">
          <p class="text-xs font-semibold text-ink-muted">{{ $t('platform_dashboard.pending_shops') }}</p>
          <p :class="['text-base sm:text-lg font-bold tnum', pendingShopCount ? 'text-warning' : 'text-ink']">{{ $t('platform_dashboard.shops_count', { count: pendingShopCount }) }}</p>
          <p class="text-[11px] text-ink-subtle">{{ pendingShopCount ? $t('platform_dashboard.pending_click_hint') : $t('platform_dashboard.all_approved') }}</p>
        </NuxtLink>
        <div class="stat-card">
          <p class="text-xs font-semibold text-ink-muted">{{ $t('platform_dashboard.total_gmv') }}</p>
          <p class="text-base sm:text-lg font-bold text-primary-ink tnum">{{ f.money(platformGrossSales) }}</p>
          <p class="text-[11px] text-ink-subtle">{{ $t('platform_dashboard.all_orders_count', { count: f.number(platformOrderCount) }) }}</p>
        </div>
        <div class="stat-card">
          <p class="text-xs font-semibold text-ink-muted">{{ $t('platform_dashboard.platform_revenue') }}</p>
          <p class="text-base sm:text-lg font-bold text-success tnum">{{ f.money(packageIncome) }}</p>
          <NuxtLink to="/admin/subscriptions" class="text-[11px] text-ink-subtle hover:underline">{{ $t('platform_dashboard.package_income_hint', { count: pendingPayments }) }}</NuxtLink>
        </div>
      </section>

      <!-- Admin: this month's numbers lead; today rides along underneath -->
      <section v-if="dash.today && dash.month" :class="['grid grid-cols-2 gap-3', isPlatformConsole ? 'sm:grid-cols-3' : 'sm:grid-cols-3 xl:grid-cols-5']">
        <StatCard
          :label="$t('dashboard.month_sales')"
          :value="f.money(dash.month.netSales)"
          :hint="$t('dashboard.today_sales_hint', { amount: f.money(dash.today.netSales), count: dash.today.orderCount })"
          icon="chart"
        />
        <StatCard
          :label="$t('dashboard.month_profit')"
          :value="f.money(dash.month.grossProfit)"
          :hint="isPlatformConsole ? `${$t('report.gross_margin')} ${f.percent(dash.month.grossMargin)}` : $t('dashboard.today_profit_hint', { amount: f.money(dash.today.grossProfit), net: f.money(dash.month.netProfit) })"
          icon="wallet"
          tone="success"
        />
        <StatCard v-if="!isPlatformConsole" :label="$t('report.cash_balance')" :value="f.money(dash.month.cashBalance)" icon="bank" :tone="dash.month.cashBalance < 0 ? 'danger' : 'primary'" />
        <StatCard v-if="!isPlatformConsole" :label="$t('report.stock_value')" :value="f.money(dash.month.stockValue)" :hint="$t('report.pieces', { count: f.number(dash.month.stockPieces) })" icon="box" />
        <StatCard
          :label="$t('report.buyers')"
          :value="f.number(dash.month.buyingCustomers)"
          :hint="$t('dashboard.buyers_hint', { count: dash.month.newCustomers, aov: f.money(dash.month.averageOrderValue) })"
          icon="users"
        />
      </section>

      <!-- Facebook CF, last 30 days: comments that became bills, and bills that got paid -->
      <NuxtLink v-if="cf && cf.totals.orders" to="/admin/lives" class="panel px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-1 hover:border-primary">
        <span class="font-bold flex items-center gap-1.5"><AppIcon name="chat" class="h-4 w-4 text-primary" />{{ $t('live.cf_card') }}</span>
        <span class="text-sm">{{ $t('live.cf_orders') }} <b class="tnum">{{ cf.totals.orders }}</b></span>
        <span class="text-sm">{{ $t('live.cf_paid') }} <b class="tnum text-success">{{ cf.totals.paid }}</b></span>
        <span class="text-sm">{{ $t('live.conversion') }} <b class="tnum">{{ cf.totals.conversion ?? 0 }}%</b></span>
        <span class="text-sm">{{ $t('live.revenue') }} <b class="tnum text-primary-ink">{{ f.money(cf.totals.revenue) }}</b></span>
      </NuxtLink>

      <div class="grid gap-3 lg:grid-cols-3">
        <!-- Admin: sales and profit over the chosen days -->
        <section v-if="dash.today" class="panel px-4 pt-3 pb-2 lg:col-span-2 min-w-0">
          <header class="flex flex-wrap items-start justify-between gap-3 mb-1">
            <div class="min-w-0">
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
          <!-- Nothing sold in the range: say so instead of drawing a flat line at zero -->
          <EmptyState v-if="days.length && !rangeTotal.orders" compact icon="chart" :message="$t('chart.no_sales', { count: rangeDays })" class="h-[200px]" />
          <TrendChart
            v-else-if="days.length"
            :points="trendPoints"
            :series-labels="[$t('report.net_sales'), $t('report.gross_profit')]"
            :title="$t('chart.sales_trend')"
            :format="f.money"
            :height="200"
          />
          <LoadingSpinner v-else />
        </section>

        <!-- Waiting for someone: beside the chart, the first thing to act on -->
        <section :class="['panel px-4 py-3', dash.today ? '' : 'lg:col-span-3']">
          <h2 class="text-sm font-bold mb-2">{{ $t('dashboard.to_do') }}</h2>
          <ul class="flex flex-col gap-1.5 text-sm">
            <li v-for="item in todo" :key="item.key">
              <NuxtLink :to="item.to" class="flex items-center justify-between gap-3 px-3 py-1.5 rounded border border-line hover:bg-surface-2">
                <span class="truncate">{{ item.label }}</span>
                <span :class="[item.count ? item.tone : 'badge-neutral', 'tnum']">{{ item.count }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </div>

      <!-- Admin, this month: where the money comes from -->
      <div v-if="dash.salesByCategory && dash.salesByChannel" class="grid gap-3 lg:grid-cols-3 items-start">
        <!-- Sales by category: interactive Donut ring + color-coded breakdown -->
        <section class="panel overflow-hidden lg:col-span-2">
          <h2 class="px-4 py-2.5 border-b border-line text-sm font-bold">{{ $t('dashboard.sales_by_category') }}</h2>
          <EmptyState v-if="!dash.salesByCategory.length" compact />
          <DonutChart
            v-else
            class="px-4 py-3"
            :rows="dash.salesByCategory.map((c) => ({
              key: String(c.categoryId ?? 'none'),
              label: c.name ? pick(c.name, c.nameEn) : $t('dashboard.no_category'),
              hint: $t('report.pieces', { count: f.number(c.qty) }),
              value: c.sales,
            }))"
            :title="$t('dashboard.sales_by_category')"
            :format="f.money"
          />
        </section>

        <!-- Online vs. shop (POS): one whole in two parts, the share on each block, figures underneath -->
        <section class="panel px-4 py-3 flex flex-col gap-3">
          <h2 class="text-sm font-bold">{{ $t('dashboard.sales_by_channel') }}</h2>
          <template v-if="channelTotal > 0">
            <div class="flex h-9 gap-0.5" role="img" :aria-label="channelSummary">
              <div
                v-for="c in channels"
                v-show="c.netSales > 0"
                :key="c.channel"
                :class="['flex items-center justify-center rounded text-xs font-bold text-white tnum min-w-0', c.bar]"
                :style="{ width: `${c.share}%` }"
                :title="`${c.label}: ${f.money(c.netSales)} (${c.share}%)`"
              >
                <span v-if="c.share >= 14">{{ c.share }}%</span>
              </div>
            </div>
            <ul class="flex flex-col gap-2 text-sm">
              <li v-for="c in channels" :key="c.channel" class="flex items-center justify-between gap-3">
                <span class="inline-flex items-center gap-2 min-w-0">
                  <span :class="['w-2.5 h-2.5 rounded-sm shrink-0', c.bar]" aria-hidden="true" />
                  <span class="truncate">{{ c.label }}</span>
                </span>
                <span class="text-right">
                  <span class="block font-semibold tnum">{{ f.money(c.netSales) }}</span>
                  <span class="block text-[11px] text-ink-subtle tnum">{{ $t('dashboard.orders_count', { count: c.orders }) }} · {{ c.share }}%</span>
                </span>
              </li>
            </ul>
          </template>
          <EmptyState v-else compact />
        </section>
      </div>

      <div class="grid gap-3 lg:grid-cols-3">
        <!-- Orders by status: two columns of tiles, each with its share and a link to that list -->
        <section class="panel px-4 py-3">
          <h2 class="text-sm font-bold mb-2">{{ $t('dashboard.orders_by_status') }}</h2>
          <ul class="grid grid-cols-2 gap-2">
            <li v-for="s in ORDER_STATUSES" :key="s">
              <NuxtLink :to="isPlatformConsole ? '/admin/shops' : { path: '/admin/orders', query: { status: s } }" class="flex flex-col gap-1.5 px-2.5 py-2 rounded border border-line hover:bg-surface-2">
                <span class="flex items-center justify-between gap-2">
                  <StatusBadge :status="s" />
                  <span class="text-sm font-bold tnum">{{ dash.ordersByStatus[s] ?? 0 }}</span>
                </span>
                <span class="h-1 rounded-full bg-surface-2">
                  <span class="block h-1 rounded-full bg-primary" :style="{ width: `${statusShare(s)}%` }" />
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Admin: best sellers this month -->
        <section v-if="dash.topProducts" class="panel overflow-hidden">
          <h2 class="px-4 py-2.5 border-b border-line text-sm font-bold">{{ $t('dashboard.top_products') }}</h2>
          <EmptyState v-if="!dash.topProducts.length" compact />
          <BarList
            v-else
            class="px-3 py-2.5"
            :rows="dash.topProducts.map((p) => ({ key: String(p.productId), label: p.name, hint: `${(p as any).shopName ? `${(p as any).shopName} · ` : ''}${p.sku} · ${$t('report.pieces', { count: f.number(p.qty) })}`, value: p.sales }))"
            :title="$t('dashboard.top_products')"
            :format="f.money"
          />
        </section>

        <!-- Platform Admin: Top Shops by Sales; Shop Owner: Low Stock alerts -->
        <section v-if="isPlatformConsole" class="panel overflow-hidden">
          <header class="px-4 py-2.5 border-b border-line flex items-center justify-between gap-3">
            <h2 class="text-sm font-bold">{{ $t('platform_dashboard.top_shops_title') }}</h2>
            <NuxtLink to="/admin/shops" class="text-xs font-semibold text-primary-ink hover:underline whitespace-nowrap">{{ $t('dashboard.see_all') }}</NuxtLink>
          </header>
          <EmptyState v-if="!platformShops.length" compact />
          <BarList
            v-else
            class="px-3 py-2.5"
            :rows="[...platformShops].sort((a, b) => b.grossSales - a.grossSales).slice(0, 5).map((s) => ({
              key: String(s.shopId),
              label: s.name,
              hint: $t('platform_dashboard.shop_orders_hint', { orders: f.number(s.orderCount), commission: f.money(s.commissionAmount) }),
              value: s.grossSales,
            }))"
            :title="$t('platform_dashboard.top_shops_title')"
            :format="f.money"
          />
        </section>

        <!-- Low stock: name first, SKU under it, what is left on the right -->
        <section v-else :class="['panel overflow-hidden', dash.topProducts ? '' : 'lg:col-span-2']">
          <header class="px-4 py-2.5 border-b border-line flex items-center justify-between gap-3">
            <h2 class="text-sm font-bold">{{ $t('dashboard.low_stock', { count: dash.lowStockAt }) }} <span v-if="dash.lowStockCount" class="badge-danger tnum">{{ dash.lowStockCount }}</span></h2>
            <NuxtLink v-if="dash.lowStockCount" to="/admin/products?lowStock=1" class="text-xs font-semibold text-primary-ink hover:underline whitespace-nowrap">{{ $t('dashboard.see_all') }}</NuxtLink>
          </header>
          <EmptyState v-if="!dash.lowStock.length" compact icon="check" :message="$t('dashboard.no_low_stock')" />
          <ul v-else class="divide-y divide-line">
            <li v-for="p in dash.lowStock" :key="p.productId" class="flex items-center justify-between gap-3 px-4 py-2">
              <span class="min-w-0">
                <span class="block truncate text-sm">{{ p.name }}</span>
                <span class="block font-mono text-[11px] text-ink-subtle">{{ p.sku }}</span>
              </span>
              <span :class="[p.stockQty > 0 ? 'badge-warning' : 'badge-danger', 'tnum']">{{ p.stockQty }}</span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { salesRepository } from '../../infrastructure/api/SalesRepository';
import type { CfReport } from '../../domain/models/Sales';
import { useAuthStore } from '../../application/stores/auth';
import { onOrderActivity, onLiveWork } from '../../composables/useOrderAlerts';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TrendChart, { type TrendPoint } from '../../components/charts/TrendChart.vue';
import DonutChart from '../../components/charts/DonutChart.vue';
import BarList from '../../components/charts/BarList.vue';
import { useLocalized } from '../../composables/useLocalized';
import { reportRepository } from '../../infrastructure/api/ReportRepository';
import { shopRepository, type ShopAdminSummary } from '../../infrastructure/api/ShopRepository';
import { billingRepository } from '../../infrastructure/api/BillingRepository';
import type { DailyRow, Dashboard } from '../../domain/models/Report';
import { ORDER_STATUSES } from '../../domain/models/Order';
import { shopToday, useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

// New orders/slips while the page is open show up without a reload.
onOrderActivity(() => void load());

const f = useFormat();
const dash = ref<Dashboard | null>(null);
const cf = ref<CfReport | null>(null);
const platformShops = ref<ShopAdminSummary[]>([]);
const pendingShopCount = computed(() => platformShops.value.filter((s) => !s.isActive).length);
const platformGrossSales = computed(() => platformShops.value.reduce((t, s) => t + s.grossSales, 0));
// Platform income = approved shop packages this month (no commission on sales).
const packageIncome = ref(0);
const pendingPayments = ref(0);
const platformOrderCount = computed(() => platformShops.value.reduce((t, s) => t + s.orderCount, 0));
const error = ref('');

const { t } = useI18n();
const authStore = useAuthStore();
const isPlatformConsole = computed(() => authStore.isPlatformAdmin && !authStore.isSupportingShop);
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

// What someone has to act on, each opening the list where it is done; amber when there is work.
const todo = computed(() => {
  const d = dash.value;
  if (!d) return [];
  if (isPlatformConsole.value) {
    return [
      { key: 'pending_shops', to: '/admin/shops', label: t('platform_dashboard.todo_pending_shops'), count: pendingShopCount.value, tone: 'badge-warning' },
      { key: 'active_shops', to: '/admin/shops', label: t('platform_dashboard.todo_all_shops'), count: platformShops.value.length, tone: 'badge-info' },
      { key: 'errors', to: '/admin/error-logs', label: t('errors.todo'), count: d.pending.errorsOpen ?? 0, tone: 'badge-danger' },
      { key: 'customers', to: '/admin/customers', label: t('nav.customers'), count: d.month?.totalCustomers ?? 0, tone: 'badge-info' },
      { key: 'reviews', to: '/admin/reviews', label: t('nav.reviews'), count: 0, tone: 'badge-neutral' },
      { key: 'readiness', to: '/admin/settings/readiness', label: t('nav.readiness'), count: 0, tone: 'badge-neutral' },
    ];
  }
  return [
    { key: 'slips', to: '/admin/orders?slipStatus=pending_review', label: t('dashboard.slips_to_check'), count: d.pending.slipsToCheck, tone: 'badge-warning' },
    { key: 'cod', to: '/admin/orders?codPending=1', label: t('cod.to_collect'), count: d.pending.codToCollect ?? 0, tone: 'badge-warning' },
    { key: 'to_pack', to: '/admin/orders?status=confirmed', label: t('dashboard.orders_to_pack'), count: d.ordersByStatus.confirmed ?? 0, tone: 'badge-info' },
    { key: 'pack_failed', to: '/admin/orders?status=pack_failed', label: t('dashboard.pack_failed'), count: d.ordersByStatus.pack_failed ?? 0, tone: 'badge-danger' },
    { key: 'imports', to: '/admin/stock-imports?status=pending', label: t('dashboard.imports_to_approve'), count: d.pending.stockImports, tone: 'badge-warning' },
    { key: 'adjustments', to: '/admin/stock-adjustments?status=pending', label: t('dashboard.adjustments_to_approve'), count: d.pending.stockAdjustments, tone: 'badge-warning' },
    { key: 'expenses', to: '/admin/expenses?status=pending', label: t('dashboard.expenses_to_approve'), count: d.pending.expenses, tone: 'badge-warning' },
    // Only for shops with products that track expiry.
    ...(d.expiry.tracking
      ? [{ key: 'expiry', to: '/admin/expiry', label: t('dashboard.expiring', { days: d.expiry.warnDays }), count: d.expiry.expired + d.expiry.soon, tone: d.expiry.expired ? 'badge-danger' : 'badge-warning' }]
      : []),
  ];
});

const { pick } = useLocalized();


// This month by channel: fixed colours (online = series 1, shop = series 2), shares that add up to 100.
const CHANNEL_LOOK = { online: 'bg-primary', staff: 'bg-series-2' } as const;
const channelTotal = computed(() => (dash.value?.salesByChannel ?? []).reduce((t, c) => t + c.netSales, 0));
const channels = computed(() => {
  const list = dash.value?.salesByChannel ?? [];
  const first = channelTotal.value > 0 ? Math.round(((list[0]?.netSales ?? 0) / channelTotal.value) * 100) : 0;
  return list.map((c, i) => ({
    ...c,
    label: t(c.channel === 'online' ? 'order.channel_online' : 'order.channel_staff'),
    bar: CHANNEL_LOOK[c.channel],
    share: i === 0 ? first : 100 - first,
  }));
});
const channelSummary = computed(() => channels.value.map((c) => `${c.label} ${c.share}%`).join(', '));

// Share of all orders, for the bar beside each status.
const statusShare = (s: string) => {
  const byStatus: Record<string, number> = dash.value ? dash.value.ordersByStatus : {};
  const most = Math.max(0, ...Object.values(byStatus));
  return most > 0 ? ((byStatus[s] ?? 0) / most) * 100 : 0;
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
    // Shop admins: how Facebook CF orders turn into paid ones (last 30 days).
    if (authStore.isAdmin && (!authStore.isPlatformAdmin || authStore.isSupportingShop)) cf.value = await salesRepository.getCfReport().catch(() => null);
    if (authStore.isPlatformAdmin && !authStore.isSupportingShop) {
      platformShops.value = await shopRepository.adminOverview().catch(() => []);
      const subs = await billingRepository.getSubscriptions({ status: 'pending' }).catch(() => null);
      packageIncome.value = subs?.incomeThisMonth ?? 0;
      pendingPayments.value = subs?.pending ?? 0;
    }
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

// Live: someone else changed this page's data.
onLiveWork(['stock_import','stock_adjustment','expense','cash_adjustment','product'], () => void load());
</script>

