<template>
  <div class="min-h-screen bg-canvas text-ink flex flex-col">
    <header class="sticky top-0 z-40 bg-surface border-b border-line">
      <div class="max-w-6xl mx-auto h-16 px-4 flex items-center gap-3">
        <!-- The logo is the way back to the shop front (icon only on phones) -->
        <NuxtLink to="/" class="shrink-0" :aria-label="$t('shop.back_home')">
          <BrandLogo class="md:hidden" mark-only />
          <BrandLogo class="hidden md:inline-flex" />
        </NuxtLink>

        <!-- Search the shop from any page -->
        <form class="flex-1 min-w-0" role="search" @submit.prevent="submitSearch">
          <div class="relative max-w-md mx-auto">
            <AppIcon name="search" class="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
            <input v-model="searchText" type="search" class="search-bar" :placeholder="$t('shop.search_placeholder')" :aria-label="$t('shop.search_placeholder')" >
          </div>
        </form>

        <!-- Staff get a visible way back to their own screens -->
        <NuxtLink v-if="authStore.isStaff" :to="homeFor(authStore.role)" class="btn-ghost px-2 shrink-0" :aria-label="$t('layout.back_office')">
          <AppIcon name="dashboard" class="h-4 w-4" />
          <span class="hidden lg:inline">{{ $t('layout.back_office') }}</span>
        </NuxtLink>

        <div class="hidden sm:flex items-center gap-1 shrink-0">
          <LangSwitch />
          <ThemeSwitch />
        </div>

        <!-- Cart: count on a badge, total on one line (icon only while empty) -->
        <NuxtLink
          to="/checkout"
          class="btn-secondary shrink-0 px-3"
          :aria-label="`${$t('shop.cart')} · ${$t('shop.cart_pieces', { count: cart.totalQty })} · ${f.money(cart.subtotal)}`"
        >
          <span class="relative">
            <AppIcon name="cart" class="h-5 w-5" />
            <span
              v-if="cart.totalQty"
              class="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold leading-[18px] text-center tnum"
            >{{ cart.totalQty > 99 ? '99+' : cart.totalQty }}</span>
          </span>
          <span v-if="cart.totalQty" class="hidden sm:inline text-sm font-bold tnum">{{ f.money(cart.subtotal) }}</span>
        </NuxtLink>

        <div ref="accountEl" class="relative shrink-0">
          <NuxtLink v-if="!authStore.isAuthenticated" to="/login" class="btn-primary px-3">
            <AppIcon name="user" class="h-4 w-4" />
            <span class="hidden sm:inline">{{ $t('auth.login') }}</span>
          </NuxtLink>
          <template v-else>
            <button type="button" class="flex items-center gap-2 h-10 px-1.5 rounded hover:bg-surface-2" :aria-expanded="menuOpen" :aria-label="$t('layout.account')" @click="menuOpen = !menuOpen">
              <span class="avatar-sm bg-primary-soft text-primary-ink">{{ initial }}</span>
            </button>
            <div v-if="menuOpen" class="panel-float absolute right-0 top-full mt-2 w-56 p-1.5 z-50">
              <p class="px-3 py-2 text-sm font-semibold truncate border-b border-line mb-1">{{ authStore.user?.fullName || authStore.user?.username }}</p>
              <NuxtLink v-if="authStore.isStaff" :to="homeFor(authStore.role)" class="menu-link">
                <AppIcon name="dashboard" class="h-4 w-4" />{{ $t('layout.back_office') }}
              </NuxtLink>
              <template v-else>
                <NuxtLink to="/account/orders" class="menu-link"><AppIcon name="receipt" class="h-4 w-4" />{{ $t('shop.my_orders') }}</NuxtLink>
                <NuxtLink to="/account/profile" class="menu-link"><AppIcon name="user" class="h-4 w-4" />{{ $t('shop.my_profile') }}</NuxtLink>
              </template>
              <div class="sm:hidden flex items-center gap-2 px-3 py-2"><LangSwitch /><ThemeSwitch /></div>
              <button type="button" class="menu-link w-full text-danger hover:bg-danger-soft" @click="logout">
                <AppIcon name="logout" class="h-4 w-4" />{{ $t('nav.logout') }}
              </button>
            </div>
          </template>
        </div>
      </div>
    </header>

    <main class="flex-1 w-full max-w-6xl mx-auto px-4 py-6 flex flex-col">
      <slot />
    </main>

    <footer class="border-t border-line bg-surface">
      <div class="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
        <span>© {{ new Date().getFullYear() }} {{ $t('layout.brand') }}</span>
        <NuxtLink to="/track" class="hover:text-ink">{{ $t('shop.track_order') }}</NuxtLink>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore, homeFor } from '../application/stores/auth';
import { useCartStore } from '../application/stores/cart';
import { useFormat } from '../composables/useFormat';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cart = useCartStore();
const f = useFormat();

const searchText = ref(String(route.query.search ?? ''));
watch(() => route.query.search, (value) => { searchText.value = String(value ?? ''); });
const submitSearch = () => {
  const search = searchText.value.trim();
  router.push({ path: '/', query: search ? { ...(route.path === '/' ? route.query : {}), search } : {} });
};

// On the shop front the list follows the box as you type (and comes back when the box is cleared);
// on other pages it waits for Enter, so the page does not jump away mid-word.
let typingTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchText, (value) => {
  if (route.path !== '/') return;
  if (typingTimer) clearTimeout(typingTimer);
  const search = value.trim();
  if (search === String(route.query.search ?? '')) return;
  typingTimer = setTimeout(() => {
    router.replace({ query: { ...route.query, search: search || undefined } });
  }, search ? 400 : 0);
});

const menuOpen = ref(false);
const accountEl = ref<HTMLElement | null>(null);
const initial = computed(() => (authStore.user?.fullName || authStore.user?.username || '?').charAt(0).toUpperCase());
watch(() => route.fullPath, () => { menuOpen.value = false; });

const onDocumentClick = (e: MouseEvent) => {
  if (menuOpen.value && accountEl.value && !accountEl.value.contains(e.target as Node)) menuOpen.value = false;
};
onMounted(() => {
  cart.load();
  document.addEventListener('click', onDocumentClick);
});
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

const logout = () => {
  authStore.logout();
  router.push('/');
};
</script>

<style scoped lang="postcss">
.menu-link {
  @apply flex items-center gap-2.5 px-3 py-2 rounded text-sm text-ink hover:bg-surface-2;
}
</style>
