<template>
  <nav
    v-if="!hideBottomNav"
    class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]"
    :aria-label="$t('bottomNav.label')"
  >
    <div class="grid grid-cols-5 h-16 max-w-screen-md mx-auto">
      <!-- 1. Home -->
      <NuxtLink
        to="/"
        class="bottom-tab"
        :class="isHome ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isHome ? 'page' : undefined"
      >
        <AppIcon name="home" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.home') }}</span>
      </NuxtLink>

      <!-- 2. Cart -->
      <NuxtLink
        to="/checkout"
        class="bottom-tab"
        :class="isCart ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isCart ? 'page' : undefined"
        :aria-label="`${$t('bottomNav.cart')} · ${$t('shop.cart_pieces', { count: cart.totalQty })}`"
      >
        <span class="relative inline-flex">
          <AppIcon name="cart" class="h-5 w-5 shrink-0" />
          <span
            v-if="cart.totalQty"
            class="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-danger text-white text-[10px] font-bold leading-[17px] text-center tnum"
          >{{ cart.totalQty > 99 ? '99+' : cart.totalQty }}</span>
        </span>
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.cart') }}</span>
      </NuxtLink>

      <!-- 3. Center (highlighted middle hub button) -->
      <NuxtLink
        to="/center"
        class="bottom-tab"
        :class="isCenter ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isCenter ? 'page' : undefined"
      >
        <span
          class="w-9 h-8 rounded-xl flex items-center justify-center transition-colors shadow-sm"
          :class="isCenter ? 'bg-primary text-white ring-2 ring-primary/25' : 'bg-primary text-white'"
        >
          <AppIcon name="globe" class="h-5 w-5 shrink-0" />
        </span>
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.center') }}</span>
      </NuxtLink>

      <!-- 4. My Shop -->
      <NuxtLink
        :to="shopTarget"
        class="bottom-tab"
        :class="isMyShop ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isMyShop ? 'page' : undefined"
      >
        <AppIcon name="store" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.my_shop') }}</span>
      </NuxtLink>

      <!-- 5. My Account -->
      <NuxtLink
        :to="accountTarget"
        class="bottom-tab"
        :class="isMyAccount ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isMyAccount ? 'page' : undefined"
      >
        <AppIcon name="user" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.my_account') }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore, homeFor } from '../../application/stores/auth';
import { useCartStore } from '../../application/stores/cart';

const route = useRoute();
const authStore = useAuthStore();
const cart = useCartStore();

const sellCreating = useState('sell-creating', () => false);
const hideBottomNav = computed(
  () => route.path.startsWith('/product/')
    || route.path === '/chat'
    || route.path === '/login'
    || route.path === '/register'
    || (route.path === '/sell' && sellCreating.value),
);

const isHome = computed(() => route.path === '/');
const isCart = computed(() => route.path === '/checkout');
const isCenter = computed(() => route.path === '/center');
const isMyShop = computed(() => route.path === '/sell' || route.path.startsWith('/admin'));
const isMyAccount = computed(
  () => route.path.startsWith('/account') || route.path === '/login' || route.path === '/register',
);

const shopTarget = computed(() => {
  if (authStore.isStaff || authStore.shops.length > 0) {
    return homeFor(authStore.effectiveRole);
  }
  return '/sell';
});

const accountTarget = computed(() => {
  if (!authStore.isAuthenticated) return '/login';
  if (authStore.isStaff) return '/admin/profile';
  return '/account/profile';
});
</script>

<style scoped lang="postcss">
.bottom-tab {
  @apply flex flex-col items-center justify-center gap-0.5 px-1 min-w-0 transition-colors select-none;
}
</style>
