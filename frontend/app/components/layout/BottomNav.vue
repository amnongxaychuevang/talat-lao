<template>
  <nav
    v-if="!hideBottomNav"
    class="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur shadow-[0_-4px_16px_rgb(0_0_0/0.06)] pb-[env(safe-area-inset-bottom)] overflow-hidden"
    :aria-label="$t('bottomNav.label')"
  >
    <div class="relative grid grid-cols-5 h-16 max-w-screen-md mx-auto">
      <!-- Spotlight: slides to the active tab; decorative only (the tab itself carries aria-current) -->
      <span
        v-if="activeIndex >= 0"
        class="spotlight pointer-events-none absolute inset-y-0 w-1/5"
        :style="{ left: `${activeIndex * 20}%` }"
        aria-hidden="true"
      >
        <span class="spotlight-cone" />
        <span class="spotlight-bar" />
      </span>
      <!-- 1. Home -->
      <NuxtLink
        to="/"
        class="bottom-tab relative z-10"
        :class="isHome ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isHome ? 'page' : undefined"
      >
        <AppIcon name="home" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.home') }}</span>
      </NuxtLink>

      <!-- 2. Cart -->
      <NuxtLink
        to="/checkout"
        class="bottom-tab relative z-10"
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

      <!-- 3. Center (same as the other tabs: the spotlight shows where you are) -->
      <NuxtLink
        to="/center"
        class="bottom-tab relative z-10"
        :class="isCenter ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isCenter ? 'page' : undefined"
      >
        <AppIcon name="globe" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.center') }}</span>
      </NuxtLink>

      <!-- 4. My Shop -->
      <NuxtLink
        :to="shopTarget"
        class="bottom-tab relative z-10"
        :class="isMyShop ? 'text-primary-ink font-semibold' : 'text-ink-muted hover:text-ink'"
        :aria-current="isMyShop ? 'page' : undefined"
      >
        <AppIcon name="store" class="h-5 w-5 shrink-0" />
        <span class="text-[11px] leading-tight truncate max-w-full">{{ $t('bottomNav.my_shop') }}</span>
      </NuxtLink>

      <!-- 5. My Account -->
      <NuxtLink
        :to="accountTarget"
        class="bottom-tab relative z-10"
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

// Which tab the spotlight sits on (-1 = none of them, e.g. an info page).
const activeIndex = computed(() => [isHome, isCart, isCenter, isMyShop, isMyAccount].findIndex((c) => c.value));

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

.spotlight {
  transition: left 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}
/* The lamp: a short glowing bar on the top edge */
.spotlight-bar {
  position: absolute;
  top: 0;
  left: 50%;
  width: 2.5rem;
  height: 3px;
  transform: translateX(-50%);
  border-radius: 0 0 9999px 9999px;
  background: rgb(var(--primary));
  box-shadow: 0 0 10px 1px rgb(var(--primary) / 0.7);
}
/* Its light: narrow at the lamp, wide at the bottom, fading out */
.spotlight-cone {
  position: absolute;
  inset: 0;
  clip-path: polygon(30% 0, 70% 0, 100% 100%, 0 100%);
  background: linear-gradient(to bottom, rgb(var(--primary) / 0.32), rgb(var(--primary) / 0.08) 70%, transparent);
}
@media (prefers-reduced-motion: reduce) {
  .spotlight { transition: none; }
}
</style>
