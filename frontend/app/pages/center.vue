<template>
  <div class="flex flex-col gap-3.5 sm:gap-5">
    <PageHeader :title="$t('center.title')" :subtitle="$t('center.subtitle')" />

    <!-- Quick actions -->
    <div class="grid grid-cols-4 gap-2 sm:gap-3">
      <NuxtLink to="/track" class="panel px-1.5 py-3 flex flex-col items-center justify-start gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="truck" class="h-5 w-5" />
        </span>
        <span class="w-full text-xs font-medium text-ink leading-tight whitespace-nowrap truncate">{{ $t('center.track_order') }}</span>
      </NuxtLink>
      <NuxtLink :to="authStore.isAuthenticated ? '/account/orders' : '/login'" class="panel px-1.5 py-3 flex flex-col items-center justify-start gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="receipt" class="h-5 w-5" />
        </span>
        <span class="w-full text-xs font-medium text-ink leading-tight whitespace-nowrap truncate">{{ $t('center.my_orders') }}</span>
      </NuxtLink>
      <NuxtLink to="/sell" class="panel px-1.5 py-3 flex flex-col items-center justify-start gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="store" class="h-5 w-5" />
        </span>
        <span class="w-full text-xs font-medium text-ink leading-tight whitespace-nowrap truncate">{{ $t('center.open_shop') }}</span>
      </NuxtLink>
      <NuxtLink :to="authStore.isAuthenticated ? '/account/wishlist' : '/login'" class="panel px-1.5 py-3 flex flex-col items-center justify-start gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="heart" class="h-5 w-5" />
        </span>
        <span class="w-full text-xs font-medium text-ink leading-tight whitespace-nowrap truncate">{{ $t('center.wishlist') }}</span>
      </NuxtLink>
    </div>

    <!-- Search shops -->
    <SearchInput v-model="search" block :placeholder="$t('center.search_placeholder')" />

    <!-- Marketplace Shops -->
    <section :aria-label="$t('center.shops_title')">
      <div class="flex items-baseline justify-between gap-2 mb-3">
        <div class="flex items-baseline gap-2 min-w-0">
          <h2 class="text-base sm:text-lg font-bold text-ink truncate">{{ $t('center.shops_title') }}</h2>
          <span v-if="!loading" class="text-xs text-ink-subtle tnum shrink-0">{{ $t('center.shops_count', { count: filteredShops.length }) }}</span>
        </div>
        <button
          v-if="!search.trim() && filteredShops.length > FEW_SHOPS"
          type="button"
          class="text-xs font-semibold text-primary-ink hover:underline shrink-0"
          @click="showAllShops = !showAllShops"
        >
          {{ showAllShops ? $t('center.collapse') : $t('product_page.see_all') }}
        </button>
      </div>

      <!-- Shop-shaped placeholders in the same grid the shops will fill -->
      <div v-if="loading && !shops.length" class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5" role="status" aria-live="polite">
        <div v-for="n in 3" :key="n" class="panel px-2 py-2.5 flex flex-col items-center gap-1.5" aria-hidden="true">
          <div class="skeleton !rounded-full w-9 h-9" />
          <div class="skeleton h-3.5 w-3/4" />
        </div>
        <span class="sr-only">{{ $t('common.loading') }}</span>
      </div>
      <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!filteredShops.length" class="panel" icon="store" :message="$t('center.no_shops')" />
      <div
        v-else
        :class="
          shopGrid
            ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5'
            : 'flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0'
        "
      >
        <NuxtLink
          v-for="s in filteredShops"
          :key="s.shopId"
          :to="`/shop/${s.slug}`"
          :class="[
            'panel px-2 py-2.5 flex flex-col items-center text-center gap-1.5 hover:border-primary transition-colors',
            shopGrid ? 'w-full min-w-0' : 'shrink-0 w-28 sm:w-36 snap-start',
          ]"
        >
          <span class="w-9 h-9 rounded-full bg-primary-soft text-primary-ink flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden border border-line">
            <img v-if="s.logoUrl" :src="resolveUrl(s.logoUrl) || undefined" alt="" class="w-full h-full object-cover" loading="lazy">
            <span v-else>{{ s.name.slice(0, 1) }}</span>
          </span>
          <p class="text-xs sm:text-sm font-semibold text-ink truncate w-full">{{ s.name }}</p>
          <!-- Stars only once some shop has reviews (then every card keeps the line, so heights stay even) -->
          <p v-if="anyRated" class="h-4 text-[11px] text-ink-muted inline-flex items-center gap-0.5 tnum">
            <template v-if="s.rating?.count"><AppIcon name="star" class="h-3 w-3 text-amber-400" />{{ s.rating.average?.toFixed(1) }} ({{ s.rating.count }})</template>
          </p>
        </NuxtLink>
      </div>
    </section>

    <!-- Trending / Best Sellers (card placeholders while the first load runs) -->
    <section v-if="loading && !shops.length" :aria-label="$t('center.trending_title')">
      <div class="skeleton h-5 w-32 mb-3" />
      <ProductGridSkeleton :count="6" />
    </section>
    <section v-else-if="filteredBestSellers.length" :aria-label="$t('center.trending_title')">
      <div class="flex items-baseline justify-between mb-3">
        <h2 class="text-base sm:text-lg font-bold text-ink">{{ $t('center.trending_title') }}</h2>
        <NuxtLink to="/" class="text-xs font-semibold text-primary-ink hover:underline">
          {{ $t('center.see_all_products') }} →
        </NuxtLink>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
        <ProductCard v-for="g in filteredBestSellers" :key="g.key" :group="g" :rank="g.rank" @pick="picked = $event" />
      </div>
    </section>

    <QtyModal :group="picked" :start-id="null" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import ProductCard from '../components/shop/ProductCard.vue';
import ProductGridSkeleton from '../components/shop/ProductGridSkeleton.vue';
import QtyModal from '../components/shop/QtyModal.vue';
import { useAuthStore } from '../application/stores/auth';
import { shopRepository } from '../infrastructure/api/ShopRepository';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useMediaUrl } from '../composables/useMediaUrl';
import type { ProductGroup, RankedProductGroup } from '../domain/models/Catalog';
import type { ShopSummary } from '../domain/models/User';
import { getErrorMessage } from '../utils/errors';

const authStore = useAuthStore();
const resolveUrl = useMediaUrl();
const shops = ref<ShopSummary[]>([]);
const bestSellers = ref<RankedProductGroup[]>([]);
const search = ref('');
const showAllShops = ref(false);
// True from the start: the first paint shows placeholders, never a flash of "no shops".
const loading = ref(true);
const error = ref('');
const picked = ref<ProductGroup | null>(null);

// Up to this many shops sit in one aligned grid; more become a sideways row (or the grid via "see all").
const FEW_SHOPS = 4;
const anyRated = computed(() => filteredShops.value.some((x) => (x.rating?.count ?? 0) > 0));
const shopGrid = computed(() => showAllShops.value || !!search.value.trim() || filteredShops.value.length <= FEW_SHOPS);
const filteredShops = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return shops.value;
  return shops.value.filter(
    (s) => s.name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q),
  );
});

const filteredBestSellers = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return bestSellers.value;
  return bestSellers.value.filter(
    (g) => g.name.toLowerCase().includes(q)
      || (g.nameEn ?? '').toLowerCase().includes(q)
      || (g.shop?.name ?? '').toLowerCase().includes(q),
  );
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [shopList, topList] = await Promise.all([
      shopRepository.list(),
      catalogRepository.getBestSellers().catch(() => []),
    ]);
    shops.value = shopList;
    bestSellers.value = topList;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

onMounted(load);
</script>
