<template>
  <div :class="['min-h-screen bg-canvas text-ink flex flex-col', { 'pb-16 md:pb-0': !onFocusedMobilePage }]">
    <header v-if="!onAuthPage" :class="['sticky top-0 z-40 bg-surface border-b border-line', { 'hidden md:block': !showMobileHeader }]">
      <div class="max-w-screen-2xl mx-auto h-14 sm:h-16 px-3 sm:px-6 lg:px-8 flex items-center gap-2 sm:gap-3">
        <!-- The logo is the way back to the shop front (desktop only; mobile uses BottomNav Home) -->
        <NuxtLink to="/" class="hidden md:inline-flex shrink-0 items-center" :aria-label="$t('shop.back_home')">
          <BrandLogo />
        </NuxtLink>

        <!-- Search the shop from any page -->
        <form class="flex-1 min-w-0" role="search" @submit.prevent="submitSearch">
          <div class="max-w-md mx-auto">
            <SearchInput v-model="searchText" block :placeholder="$t('shop.search_placeholder')" />
          </div>
        </form>

        <!-- Track Order: quick access in the desktop top navbar (mobile uses Center hub & Account menu) -->
        <NuxtLink
          to="/track"
          :class="[
            'btn-ghost px-2.5 shrink-0 hidden md:inline-flex items-center gap-1.5 text-sm',
            route.path === '/track' ? 'bg-primary-soft text-primary-ink font-semibold' : '',
          ]"
          :title="$t('shop.track_order')"
        >
          <AppIcon name="truck" class="h-4 w-4" />
          <span>{{ $t('shop.track_order') }}</span>
        </NuxtLink>

        <!-- Staff get a visible way back to their own screens -->
        <NuxtLink v-if="authStore.isStaff" :to="homeFor(authStore.effectiveRole)" class="btn-ghost px-2 shrink-0" :aria-label="$t('layout.back_office')">
          <AppIcon name="dashboard" class="h-4 w-4" />
          <span class="hidden lg:inline">{{ $t('layout.back_office') }}</span>
        </NuxtLink>

        <div class="hidden sm:flex items-center gap-1 shrink-0">
          <LangSwitch />
          <ThemeSwitch />
        </div>

        <!-- Cart: count on a badge, total on one line (hidden on mobile where BottomNav shows it) -->
        <NuxtLink
          to="/checkout"
          class="btn-secondary shrink-0 px-3 hidden md:inline-flex"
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

        <div ref="accountEl" class="relative shrink-0 hidden md:block">
          <template v-if="!authStore.isAuthenticated">
            <!-- Not on the sign-in pages themselves -->
            <!-- Quiet account icon like the cart: hidden on mobile where BottomNav has My Account -->
            <NuxtLink v-if="!onAuthPage" to="/login" class="btn-secondary shrink-0 px-3 hidden md:inline-flex" :aria-label="$t('auth.login')" :title="$t('auth.login')">
              <AppIcon name="user" class="h-5 w-5" />
            </NuxtLink>
          </template>
          <template v-else>
            <button type="button" class="flex items-center gap-2 h-10 px-1.5 rounded hover:bg-surface-2" :aria-expanded="menuOpen" :aria-label="$t('layout.account')" @click="menuOpen = !menuOpen">
              <span class="avatar-sm bg-primary-soft text-primary-ink">{{ initial }}</span>
            </button>
            <div v-if="menuOpen" class="panel-float absolute right-0 top-full mt-2 w-56 p-1.5 z-50">
              <p class="px-3 py-2 text-sm font-semibold truncate border-b border-line mb-1">{{ authStore.user?.fullName || authStore.user?.username }}</p>
              <NuxtLink v-if="authStore.isStaff" :to="homeFor(authStore.effectiveRole)" class="menu-link">
                <AppIcon name="dashboard" class="h-4 w-4" />{{ $t('layout.back_office') }}
              </NuxtLink>
              <template v-else>
                <NuxtLink to="/account/orders" class="menu-link"><AppIcon name="receipt" class="h-4 w-4" />{{ $t('shop.my_orders') }}</NuxtLink>
                <NuxtLink to="/account/points" class="menu-link"><AppIcon name="star" class="h-4 w-4" />{{ $t('points.title') }}</NuxtLink>
                <NuxtLink to="/account/wishlist" class="menu-link"><AppIcon name="heart" class="h-4 w-4" />{{ $t('wishlist.title') }}</NuxtLink>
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

    <main :class="['flex-1 w-full max-w-screen-2xl mx-auto flex flex-col', onChatPage ? 'p-0 md:px-6 lg:px-8 md:py-6' : 'px-3.5 sm:px-6 lg:px-8 py-3.5 sm:py-6']">
      <slot />
    </main>

    <footer v-if="!onAuthPage" class="hidden md:block border-t border-line bg-surface overflow-hidden">
      <div class="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-4 text-xs text-ink-subtle">
        <!-- Smooth horizontal scrolling ticker (pauses on hover) -->
        <div class="relative flex-1 overflow-hidden">
          <div class="footer-marquee flex items-center gap-8 whitespace-nowrap">
            <span v-for="(item, idx) in marqueeItems" :key="`a-${idx}`" class="inline-flex items-center gap-2">
              <span>{{ item }}</span>
              <span class="text-line-strong" aria-hidden="true">•</span>
            </span>
            <span v-for="(item, idx) in marqueeItems" :key="`b-${idx}`" class="inline-flex items-center gap-2" aria-hidden="true">
              <span>{{ item }}</span>
              <span class="text-line-strong">•</span>
            </span>
          </div>
        </div>
      </div>
    </footer>

    <LiveChatWidget v-if="!onChatPage && !onAuthPage" />
    <InstallAppBanner v-if="!onAuthPage && !onChatPage" />
    <BottomNav v-if="!onAuthPage" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore, homeFor } from '../application/stores/auth';
import { useCartStore } from '../application/stores/cart';
import { useFormat } from '../composables/useFormat';
import LiveChatWidget from '../components/shop/LiveChatWidget.vue';
import BottomNav from '../components/layout/BottomNav.vue';
import InstallAppBanner from '../components/shop/InstallAppBanner.vue';
import { useInfoPageLinks, useShop } from '../composables/useShop';
import { useLocalized } from '../composables/useLocalized';

const shop = useShop();
const pageLinks = useInfoPageLinks();
const { pick } = useLocalized();
const { locale } = useI18n();
const marqueeItems = computed(() =>
  locale.value === 'en'
    ? [
        '🛍️ TalatLao — Laos Online Marketplace for Quality Products',
        '🚚 Fast Nationwide Delivery: Anousith Express · HAL Logistics · Mixay Express',
        '💳 Secure Payment: Bank QR Transfer (BCEL One / LDB) & Cash on Delivery (COD)',
        '📦 24/7 Real-Time Online Order Tracking',
        '🏪 Open Your Online Shop on TalatLao & Reach Customers Nationwide',
      ]
    : [
        '🛍️ ຕະຫຼາດລາວ (TalatLao) — ຕະຫຼາດອອນລາຍລວມສິນຄ້າຄຸນນະພາບທົ່ວປະເທດລາວ',
        '🚚 ຈັດສົ່ງດ່ວນທົ່ວປະເທດ: ອະນຸສິດ (Anousith) · ຮຸ່ງອາລຸນ (HAL) · ມີໄຊ (Mixay)',
        '💳 ຊຳລະເງິນປອດໄພ: ໂອນຜ່ານ QR ທະນາຄານ (BCEL One / LDB) ແລະ ເກັບເງິນປາຍທາງ (COD)',
        '📦 ກວດສອບ ແລະ ຕິດຕາມສະຖານະອໍເດີອອນລາຍໄດ້ຕະຫຼອດ 24 ຊົ່ວໂມງ',
        '🏪 ເປີດຮ້ານຄ້າອອນລາຍກັບຕະຫຼາດລາວ — ຂາຍງ່າຍ ກະຈາຍສິນຄ້າທົ່ວປະເທດ',
      ],
);
const route = useRoute();
const router = useRouter();
const onAuthPage = computed(() => ['/login', '/register', '/forgot-password', '/reset-password'].includes(route.path));
const onChatPage = computed(() => route.path === '/chat');
const showMobileHeader = computed(() => route.path === '/' || route.path.startsWith('/shop/'));
const sellCreating = useState('sell-creating', () => false);
const onFocusedMobilePage = computed(
  () => route.path.startsWith('/product/') || onChatPage.value || onAuthPage.value || (route.path === '/sell' && sellCreating.value),
);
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
// Signed in as a customer (now or later on this page): the cart follows them across devices.
watch(() => authStore.isCustomer, (isCustomer) => { if (isCustomer) void cart.followCustomer(); }, { immediate: import.meta.client });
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
.footer-marquee {
  width: max-content;
  animation: footer-scroll 38s linear infinite;
}
.footer-marquee:hover {
  animation-play-state: paused;
}
@keyframes footer-scroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}
</style>
