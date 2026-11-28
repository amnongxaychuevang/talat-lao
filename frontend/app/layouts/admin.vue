<template>
  <AppShell :sections="sections" portal-key="layout.portal_admin" :badges="badges">
    <template #topbar>
      <div v-if="authStore.isSupportingShop" class="flex items-center gap-2 rounded-lg border border-primary bg-primary-soft px-2.5 py-1 text-xs">
        <span class="font-semibold text-primary-ink">
          {{ $t('platform_dashboard.supporting_shop_banner', { name: authStore.activeShop?.name || `#${authStore.activeShopId}` }) }}
        </span>
        <button
          type="button"
          class="rounded bg-primary px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-primary-hover transition-colors"
          @click="onExitSupport"
        >
          {{ $t('platform_dashboard.back_to_platform') }}
        </button>
      </div>
      <div v-else-if="authStore.shops.length" class="flex items-center gap-2">
        <select
          v-if="authStore.shops.length > 1"
          :value="authStore.activeShopId ?? ''"
          aria-label="Active shop"
          class="h-9 rounded border border-line bg-surface px-2.5 text-xs font-medium text-ink focus:outline-none focus:border-primary"
          @change="onSwitchShop"
        >
          <option v-for="s in authStore.shops" :key="s.shopId" :value="s.shopId">
            {{ s.name }}
          </option>
        </select>
        <span
          v-else-if="authStore.activeShop"
          class="hidden sm:inline-flex items-center px-2.5 h-8 rounded bg-surface-2 border border-line text-xs font-medium text-ink-muted"
        >
          {{ authStore.activeShop.name }}
        </span>
      </div>
      <button
        type="button"
        class="w-9 h-9 rounded flex items-center justify-center border border-line text-ink-muted hover:text-ink hover:bg-surface-2"
        :title="soundOn ? $t('alerts.sound_off') : $t('alerts.sound_on')"
        :aria-label="soundOn ? $t('alerts.sound_off') : $t('alerts.sound_on')"
        :aria-pressed="soundOn"
        @click="toggleSound"
      >
        <AppIcon :name="soundOn ? 'bell' : 'bellOff'" class="h-5 w-5" />
      </button>
    </template>
    <slot />
    <OrderAlerts :alerts="alerts" :describe="describe" @dismiss="dismiss" />
  </AppShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AppShell from '../components/layout/AppShell.vue';
import OrderAlerts from '../components/admin/OrderAlerts.vue';
import { onBadgesRefresh, onLiveWork, onOrderActivity, useOrderAlerts, type OrderAlert } from '../composables/useOrderAlerts';
import { useChatSocket } from '../composables/useChatSocket';
import { useFormat } from '../composables/useFormat';
import { ADMIN_NAV, canOpen, type AdminFeature } from '../components/layout/adminNav';
import type { ShellNavSection } from '../components/layout/types';
import { useAuthStore } from '../application/stores/auth';
import { reportRepository } from '../infrastructure/api/ReportRepository';
import { orderRepository } from '../infrastructure/api/OrderRepository';

const authStore = useAuthStore();

// Options this shop uses (from the dashboard); their menu entries show only then.
const features = ref(new Set<AdminFeature>());

// Only the entries this role may open, and of options only those in use; empty sections drop out.
const sections = computed<ShellNavSection[]>(() =>
  ADMIN_NAV.map((s) => ({
    ...s,
    items: s.items.filter(
      (i) =>
        canOpen(authStore.effectiveRole, i.roles) &&
        (!i.feature || features.value.has(i.feature)) &&
        (!i.platformOnly || authStore.isPlatformAdmin) &&
        (!i.shopOnly || !authStore.isPlatformAdmin || authStore.isSupportingShop),
    ),
  })).filter((s) => s.items.length),
);

const onExitSupport = () => {
  authStore.exitShopSupport();
  navigateTo('/admin/shops');
};

const onSwitchShop = (e: Event) => {
  const id = Number((e.target as HTMLSelectElement).value);
  if (id > 0) {
    authStore.setActiveShop(id);
    window.location.reload();
  }
};

// Work waiting for someone, shown as red counts in the sidebar.
const badges = ref<Record<string, number>>({});
const loadBadges = async () => {
  try {
    if (authStore.role === 'pack_team') {
      const counts = await orderRepository.getStatusCounts();
      badges.value = { '/admin/pack': counts.confirmed ?? 0 };
      return;
    }
    const dash = await reportRepository.getDashboard();
    badges.value = {
      '/admin/shops': authStore.isPlatformAdmin ? ((dash.pending as any).pendingShops ?? 0) : 0,
      '/admin/error-logs': authStore.isPlatformAdmin ? (dash.pending.errorsOpen ?? 0) : 0,
      '/admin/orders': dash.pending.slipsToCheck,
      '/admin/chat': dash.pending.unreadChats ?? 0,
      '/admin/products': dash.lowStockCount,
      '/admin/stock-imports': authStore.isAdmin ? dash.pending.stockImports : 0,
      '/admin/stock-adjustments': authStore.isAdmin ? dash.pending.stockAdjustments : 0,
      '/admin/expenses': authStore.isAdmin ? dash.pending.expenses : 0,
      '/admin/pack': dash.ordersByStatus.confirmed ?? 0,
      '/admin/expiry': dash.expiry.expired + dash.expiry.soon,
    };
    features.value = new Set(dash.expiry.tracking ? ['expiry'] : []);
  } catch {
    // Counts are a convenience; the pages still work without them.
  }
};

// New online orders and slips (sales desk) or bills to pack (pack team): ring and show.
const { t } = useI18n();
const f = useFormat();
const describe = (a: OrderAlert) => ({
  title: t(`alerts.${a.kind}`),
  body: [a.orderNo, a.recipientName, a.totalAmount !== undefined ? f.money(a.totalAmount) : null].filter(Boolean).join(" · "),
});
const { alerts, soundOn, toggleSound, dismiss } = useOrderAlerts(() => void loadBadges(), describe);
onOrderActivity(() => void loadBadges());
onBadgesRefresh(() => void loadBadges());
onLiveWork(['error_log', 'shop', 'stock_import', 'stock_adjustment', 'expense', 'product'], () => void loadBadges());
const { connect: connectChat } = useChatSocket({
  onMessage() {
    void loadBadges();
  },
});

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  connectChat();
  void loadBadges();
  timer = setInterval(loadBadges, 60_000);
});
onBeforeUnmount(() => timer && clearInterval(timer));
</script>
