<template>
  <AppShell :sections="sections" portal-key="layout.portal_admin" :badges="badges">
    <slot />
  </AppShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import AppShell from '../components/layout/AppShell.vue';
import { ADMIN_NAV, canOpen } from '../components/layout/adminNav';
import type { ShellNavSection } from '../components/layout/types';
import { useAuthStore } from '../application/stores/auth';
import { reportRepository } from '../infrastructure/api/ReportRepository';
import { orderRepository } from '../infrastructure/api/OrderRepository';

const authStore = useAuthStore();

// Only the entries this role may open; empty sections drop out.
const sections = computed<ShellNavSection[]>(() =>
  ADMIN_NAV.map((s) => ({ ...s, items: s.items.filter((i) => canOpen(authStore.role, i.roles)) }))
    .filter((s) => s.items.length),
);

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
      '/admin/orders': dash.pending.slipsToCheck,
      '/admin/stock-imports': authStore.isAdmin ? dash.pending.stockImports : 0,
      '/admin/expenses': authStore.isAdmin ? dash.pending.expenses : 0,
      '/admin/pack': dash.ordersByStatus.confirmed ?? 0,
    };
  } catch {
    // Counts are a convenience; the pages still work without them.
  }
};

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  void loadBadges();
  timer = setInterval(loadBadges, 60_000);
});
onBeforeUnmount(() => timer && clearInterval(timer));
</script>
