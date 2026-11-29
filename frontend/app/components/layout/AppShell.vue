<template>
  <div class="min-h-screen bg-canvas text-ink">
    <!-- Mobile drawer backdrop -->
    <div v-if="drawerOpen" class="fixed inset-0 z-[90] bg-ink/40 lg:hidden" @click="drawerOpen = false" />

    <!-- ── Sidebar ───────────────────────────────────────── -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-[100] flex flex-col bg-surface border-r border-line transition-[width,transform] duration-200',
        drawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        railCollapsed ? 'w-60 lg:w-16' : 'w-60',
      ]"
    >
      <!-- Brand -->
      <div class="h-16 flex items-center gap-3 px-4 border-b border-line shrink-0">
        <BrandLogo size="md" :mark-only="railCollapsed" :tagline="$t(portalKey)" />
      </div>

      <!-- Navigation -->
      <nav class="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-1" :aria-label="$t(portalKey)">
        <div v-for="section in sections" :key="section.key">
          <component
            :is="section.collapsible ? 'button' : 'p'"
            v-if="!section.hideHeader"
            v-show="!railCollapsed"
            :type="section.collapsible ? 'button' : undefined"
            :aria-expanded="section.collapsible ? isSectionOpen(section) : undefined"
            :class="[
              'nav-item w-full justify-between select-none',
              section.collapsible
                ? 'cursor-pointer font-semibold text-ink hover:bg-surface-2'
                : 'cursor-default font-semibold text-ink-subtle',
              sectionHasActive(section) && !isSectionOpen(section) ? 'bg-primary-soft text-primary-ink' : '',
            ]"
            @click="section.collapsible && toggleSection(section.key)"
          >
            <span class="flex items-center gap-3 min-w-0 flex-1">
              <AppIcon v-if="section.icon" :name="String(section.icon)" class="h-[18px] w-[18px] shrink-0" />
              <span class="truncate text-left leading-5">{{ $te(`navSection.${section.key}`) ? $t(`navSection.${section.key}`) : $t(`nav.${section.key}`) }}</span>
            </span>
            <span class="flex items-center gap-1.5 shrink-0">
              <span
                v-if="section.collapsible && !isSectionOpen(section) && sectionBadgeCount(section) > 0"
                class="min-w-5 h-5 px-1.5 rounded-full bg-danger-soft text-danger text-[11px] font-bold flex items-center justify-center tnum"
              >{{ sectionBadgeCount(section) }}</span>
              <AppIcon
                v-if="section.collapsible"
                name="chevronDown"
                :class="['h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150', isSectionOpen(section) ? 'rotate-180 text-primary' : '']"
              />
            </span>
          </component>

          <ul
            v-show="railCollapsed || isSectionOpen(section)"
            :class="[
              'space-y-0.5',
              !railCollapsed && section.collapsible && !section.hideHeader ? 'mt-0.5 ml-4 pl-2 border-l border-line' : '',
            ]"
          >
            <li v-for="item in section.items" :key="item.to">
              <NuxtLink
                :to="item.to"
                :class="['nav-item', isActive(item.to) ? 'active' : '', railCollapsed ? 'lg:justify-center lg:px-0' : '']"
                :title="railCollapsed ? $t(item.key) : undefined"
                :aria-current="isActive(item.to) ? 'page' : undefined"
                @click="drawerOpen = false; if (!section.collapsible) openedSectionKey = null"
              >
                <AppIcon :name="String(item.icon)" class="h-[18px] w-[18px] shrink-0" />
                <span v-show="!railCollapsed" class="min-w-0 flex-1 truncate leading-5">{{ $t(item.key) }}</span>
                <span
                  v-if="badges[item.to]"
                  v-show="!railCollapsed"
                  class="min-w-5 h-5 px-1.5 rounded-full bg-danger-soft text-danger text-[11px] font-bold flex items-center justify-center tnum"
                  :aria-label="$t('layout.pending_count', { count: badges[item.to] })"
                >{{ badges[item.to] }}</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </nav>

      <!-- Logout (sidebar footer) -->
      <div class="border-t border-line p-3 shrink-0">
        <button
          type="button"
          :class="[
            'w-full flex items-center justify-center gap-2 px-3 py-2 rounded text-sm font-medium text-danger hover:bg-danger-soft transition-colors',
            railCollapsed ? 'lg:px-0' : '',
          ]"
          :title="railCollapsed ? $t('nav.logout') : undefined"
          @click="handleLogout"
        >
          <AppIcon name="logout" class="h-[18px] w-[18px] shrink-0" />
          <span v-show="!railCollapsed" class="truncate leading-5">{{ $t('nav.logout') }}</span>
        </button>
      </div>
    </aside>

    <!-- ── Main column ───────────────────────────────────── -->
    <div :class="['flex flex-col min-h-screen transition-[padding] duration-200', railCollapsed ? 'lg:pl-16' : 'lg:pl-60']">
      <header class="sticky top-0 z-40 h-16 flex items-center gap-3 px-4 sm:px-6 bg-surface border-b border-line">
        <button
          type="button"
          class="lg:hidden w-9 h-9 rounded flex items-center justify-center text-ink-muted hover:bg-surface-2 hover:text-ink"
          :aria-label="$t('layout.open_menu')"
          @click="drawerOpen = true"
        >
          <AppIcon name="menu" class="h-5 w-5" />
        </button>

        <button
          type="button"
          class="hidden lg:inline-flex w-9 h-9 rounded items-center justify-center border border-line text-ink-muted hover:bg-surface-2 hover:text-ink transition-colors"
          :title="railCollapsed ? $t('layout.expand_sidebar') : $t('layout.collapse_sidebar')"
          :aria-label="railCollapsed ? $t('layout.expand_sidebar') : $t('layout.collapse_sidebar')"
          @click="railCollapsed = !railCollapsed"
        >
          <svg xmlns="http://www.w3.org/2000/svg" :class="['h-4 w-4 transition-transform duration-200', railCollapsed ? 'rotate-180' : '']" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>

        <h1 class="min-w-0 text-lg font-bold leading-tight truncate">{{ pageTitle }}</h1>

        <div class="flex-1" />

        <slot name="topbar" />
        <NuxtLink to="/" class="btn-ghost hidden sm:inline-flex" :title="$t('layout.open_shop')">
          <AppIcon name="home" class="h-4 w-4" />
          <span class="hidden md:inline">{{ $t('layout.open_shop') }}</span>
        </NuxtLink>
        <LangSwitch />
        <ThemeSwitch />

        <!-- Account menu -->
        <div ref="accountEl" class="relative">
          <button
            type="button"
            class="flex items-center gap-2.5 h-10 pl-1.5 pr-2 rounded hover:bg-surface-2"
            :aria-label="$t('layout.account')"
            :aria-expanded="accountOpen"
            @click="accountOpen = !accountOpen"
          >
            <span class="avatar-sm bg-primary-soft text-primary-ink">{{ userInitial }}</span>
            <span class="hidden md:block text-left leading-tight">
              <span class="block text-sm font-semibold text-ink max-w-[10rem] truncate">{{ userName }}</span>
              <span class="block text-[11px] text-ink-subtle">{{ roleLabel }}</span>
            </span>
            <AppIcon name="chevronDown" class="hidden md:block h-4 w-4 text-ink-subtle" />
          </button>

          <div v-if="accountOpen" class="panel-float absolute right-0 top-full mt-2 w-56 p-1.5 z-50">
            <div class="px-3 py-2 border-b border-line mb-1 md:hidden">
              <p class="text-sm font-semibold truncate">{{ userName }}</p>
              <p class="text-[11px] text-ink-subtle">{{ roleLabel }}</p>
            </div>
            <NuxtLink to="/admin/profile" class="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm text-ink hover:bg-surface-2">
              <AppIcon name="key" class="h-4 w-4" />
              {{ $t('password.change_title') }}
            </NuxtLink>
            <button
              type="button"
              class="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm text-danger hover:bg-danger-soft"
              @click="handleLogout"
            >
              <AppIcon name="logout" class="h-4 w-4" />
              {{ $t('nav.logout') }}
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../application/stores/auth';
import type { ShellNavSection } from './types';

const props = withDefaults(defineProps<{
  sections: ShellNavSection[];
  /** i18n key of the portal name shown under the brand. */
  portalKey: string;
  /** Pending-item counts keyed by nav route, e.g. { '/admin/expenses': 3 }. */
  badges?: Record<string, number>;
}>(), {
  badges: () => ({}),
});

const route = useRoute();
const router = useRouter();
const { t, te } = useI18n();
const authStore = useAuthStore();

// ── Active route: the single most specific matching link ──
const allItems = computed(() => props.sections.flatMap((s) => s.items));
const matchesTarget = (to: string) => {
  const [toPath, toQuery] = to.split('?');
  if (!toPath) return false;
  const pathMatch = route.path === toPath || (toPath !== '/admin' && route.path.startsWith(toPath + '/'));
  if (!pathMatch) return false;
  if (!toQuery) return true;
  const params = new URLSearchParams(toQuery);
  for (const [k, v] of params.entries()) {
    const actual = route.query[k] ?? (toPath === '/admin/reports' && k === 'tab' ? 'summary' : undefined);
    if (String(actual ?? '') !== v) return false;
  }
  return true;
};
const activeLink = computed(() => {
  const matches = allItems.value
    .map((i) => i.to)
    .filter(matchesTarget);
  return matches.sort((a, b) => b.length - a.length)[0] ?? '';
});
const isActive = (to: string) => activeLink.value === to;
const activeItem = computed(() => allItems.value.find((i) => i.to === activeLink.value));
const pageTitle = computed(() => (activeItem.value ? t(activeItem.value.key) : t(props.portalKey)));

// ── Sections (single-open accordion, zero flicker on child click) ──
const sectionHasActive = (s: ShellNavSection) => s.items.some((i) => isActive(i.to));
const activeSectionKey = computed(
  () => props.sections.find((s) => s.collapsible && sectionHasActive(s))?.key ?? null,
);
const openedSectionKey = ref<string | null>(activeSectionKey.value);
watch(activeSectionKey, (key) => {
  if (key !== null) openedSectionKey.value = key;
});
const sectionBadgeCount = (s: ShellNavSection) =>
  s.items.reduce((sum, item) => sum + (props.badges[item.to] ?? 0), 0);
const isSectionOpen = (s: ShellNavSection) => !s.collapsible || openedSectionKey.value === s.key;
const toggleSection = (key: string) => {
  openedSectionKey.value = openedSectionKey.value === key ? null : key;
};

// ── Sidebar state ──
const drawerOpen = ref(false);
const railCollapsed = ref(false);
watch(() => route.fullPath, () => {
  drawerOpen.value = false;
  accountOpen.value = false;
});

// ── Account ──
const accountOpen = ref(false);
const accountEl = ref<HTMLElement | null>(null);
const userName = computed(() => authStore.user?.fullName || authStore.user?.username || '');
const userInitial = computed(() => (userName.value || '?').charAt(0).toUpperCase());
const roleLabel = computed(() => {
  if (authStore.isPlatformAdmin) return t('role.admin');
  const shopRole = authStore.activeShop?.memberRole;
  if (shopRole) return te(`shop_role.${shopRole}`) ? t(`shop_role.${shopRole}`) : shopRole;
  const code = authStore.effectiveRole || authStore.user?.role;
  return code && te(`role.${code}`) ? t(`role.${code}`) : code ?? '';
});

const onDocumentClick = (e: MouseEvent) => {
  if (accountOpen.value && accountEl.value && !accountEl.value.contains(e.target as Node)) {
    accountOpen.value = false;
  }
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

const handleLogout = () => {
  accountOpen.value = false;
  authStore.logout();
  router.push('/login');
};
</script>
