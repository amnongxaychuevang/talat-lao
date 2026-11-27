<template>
  <div class="flex flex-col gap-3.5 sm:gap-5">
    <PageHeader :title="$t('center.title')" :subtitle="$t('center.subtitle')" />

    <!-- Quick actions -->
    <div class="grid grid-cols-4 gap-2 sm:gap-3">
      <NuxtLink to="/track" class="panel p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="truck" class="h-5 w-5" />
        </span>
        <span class="text-xs font-medium text-ink leading-tight">{{ $t('center.track_order') }}</span>
      </NuxtLink>
      <NuxtLink :to="authStore.isAuthenticated ? '/account/orders' : '/login'" class="panel p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="receipt" class="h-5 w-5" />
        </span>
        <span class="text-xs font-medium text-ink leading-tight">{{ $t('center.my_orders') }}</span>
      </NuxtLink>
      <NuxtLink to="/sell" class="panel p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="store" class="h-5 w-5" />
        </span>
        <span class="text-xs font-medium text-ink leading-tight">{{ $t('center.open_shop') }}</span>
      </NuxtLink>
      <NuxtLink :to="authStore.isAuthenticated ? '/account/wishlist' : '/login'" class="panel p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary transition-colors">
        <span class="w-9 h-9 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
          <AppIcon name="heart" class="h-5 w-5" />
        </span>
        <span class="text-xs font-medium text-ink leading-tight">{{ $t('center.wishlist') }}</span>
      </NuxtLink>
    </div>

    <!-- Search shops -->
    <SearchInput v-model="search" block :placeholder="$t('center.search_placeholder')" />

    <!-- Marketplace Shops -->
    <section :aria-label="$t('center.shops_title')">
      <div class="flex items-baseline justify-between gap-2 mb-3">
        <div class="flex items-baseline gap-2 min-w-0">
          <h2 class="text-base sm:text-lg font-bold text-ink truncate">{{ $t('center.shops_title') }}</h2>
          <span class="text-xs text-ink-subtle tnum shrink-0">{{ $t('center.shops_count', { count: filteredShops.length }) }}</span>
        </div>
        <button
          v-if="!search.trim() && filteredShops.length > 2"
          type="button"
          class="text-xs font-semibold text-primary-ink hover:underline shrink-0"
          @click="showAllShops = !showAllShops"
        >
          {{ showAllShops ? $t('center.collapse') : $t('product_page.see_all') }}
        </button>
      </div>

      <ProductGridSkeleton v-if="loading && !shops.length" :count="6" />
      <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!filteredShops.length" class="panel" icon="store" :message="$t('center.no_shops')" />
      <div
        v-else
        :class="
          showAllShops || search.trim()
            ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3'
            : 'flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0'
        "
      >
        <NuxtLink
          v-for="s in filteredShops"
          :key="s.shopId"
          :to="`/shop/${s.slug}`"
          :class="[
            'panel p-3 flex flex-col items-center text-center gap-2 hover:border-primary transition-colors',
            showAllShops || search.trim() ? 'w-full' : 'shrink-0 w-28 sm:w-36 snap-start',
          ]"
        >
          <span class="w-12 h-12 rounded-full bg-primary-soft text-primary-ink flex items-center justify-center font-bold text-lg shrink-0 overflow-hidden border border-line">
            <img v-if="s.logoUrl" :src="resolveUrl(s.logoUrl) || undefined" alt="" class="w-full h-full object-cover" loading="lazy">
            <span v-else>{{ s.name.slice(0, 1) }}</span>
          </span>
          <p class="text-xs sm:text-sm font-semibold text-ink truncate w-full">{{ s.name }}</p>
        </NuxtLink>
      </div>
    </section>

    <!-- Trending / Best Sellers -->
    <section v-if="filteredBestSellers.length" :aria-label="$t('center.trending_title')">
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
const loading = ref(false);
const error = ref('');
const picked = ref<ProductGroup | null>(null);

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
