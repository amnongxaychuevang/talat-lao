<template>
  <div class="flex flex-col gap-6">
    <TrustBar />

    <!-- "ຂາຍດີ": what sold most lately, only on the plain shop front (not while searching or in a category) -->
    <section v-if="!search && !categoryId && bestSellers.length" :aria-label="$t('shop.best_sellers')">
      <h2 class="text-xl font-bold mb-3">🔥 {{ $t('shop.best_sellers') }}</h2>
      <!-- Phones and tablets: one row that scrolls sideways; wide screens: five columns -->
      <div class="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-thin pb-2 -mx-4 px-4 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-5 lg:overflow-visible">
        <ProductCard
          v-for="g in bestSellers"
          :key="g.key"
          :group="g"
          :rank="g.rank"
          class="w-40 sm:w-48 shrink-0 snap-start lg:w-auto"
          @pick="picked = $event"
        />
      </div>
    </section>

    <!-- Categories, as the shop front -->
    <section :aria-label="$t('shop.categories')">
      <h2 class="text-sm font-bold text-ink-muted mb-3">{{ $t('shop.categories') }}</h2>
      <div class="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
        <button type="button" :class="chip(!categoryId)" @click="pickCategory(undefined)">{{ $t('shop.all_categories') }}</button>
        <button
          v-for="c in categories"
          :key="c.categoryId"
          type="button"
          :class="chip(categoryId === c.categoryId)"
          @click="pickCategory(c.categoryId)"
        >{{ c.name }}</button>
      </div>
    </section>

    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-xl font-bold">
        <template v-if="search">{{ $t('shop.results_for', { search }) }}</template>
        <template v-else>{{ activeCategory?.name ?? $t('shop.all_products') }}</template>
      </h1>
      <p class="text-sm text-ink-subtle tnum">{{ $t('shop.product_count', { count: total }) }}</p>
    </div>

    <LoadingSpinner v-if="loading && !groups.length" />
    <p v-else-if="error" class="panel p-6 text-center text-danger">{{ error }}</p>
    <div v-else-if="!groups.length" class="panel py-16 text-center">
      <AppIcon name="search" class="h-10 w-10 mx-auto text-ink-subtle mb-3" />
      <p class="font-medium">{{ $t('shop.no_products') }}</p>
      <!-- Nothing matched: one click back to every product -->
      <button v-if="search || categoryId" type="button" class="btn-secondary mt-4" @click="router.push({ query: {} })">
        {{ $t('shop.clear_search') }}
      </button>
    </div>
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      <ProductCard v-for="g in groups" :key="g.key" :group="g" @pick="picked = $event" />
    </div>

    <div v-if="groups.length < total" class="flex justify-center">
      <button type="button" class="btn-secondary" :disabled="loading" @click="loadMore">{{ $t('shop.load_more') }}</button>
    </div>

    <QtyModal :group="picked" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProductCard from '../components/shop/ProductCard.vue';
import QtyModal from '../components/shop/QtyModal.vue';
import TrustBar from '../components/shop/TrustBar.vue';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useCartStore } from '../application/stores/cart';
import type { Category, ProductGroup, RankedProductGroup } from '../domain/models/Catalog';
import { getErrorMessage } from '../utils/errors';

const PAGE_SIZE = 40;
// One row of five on a wide screen.
const BEST_SELLER_COUNT = 5;

const route = useRoute();
const router = useRouter();
const cart = useCartStore();

const categories = ref<Category[]>([]);
const groups = ref<ProductGroup[]>([]);
const bestSellers = ref<RankedProductGroup[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref('');
const picked = ref<ProductGroup | null>(null);

const search = computed(() => String(route.query.search ?? '').trim());
const categoryId = computed(() => (route.query.category ? Number(route.query.category) : undefined));
const activeCategory = computed(() => categories.value.find((c) => c.categoryId === categoryId.value));

const chip = (active: boolean) => [
  'shrink-0 px-4 h-9 rounded-full border text-sm font-semibold transition-colors',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const pickCategory = (id: number | undefined) => {
  router.push({ query: { ...route.query, category: id || undefined } });
};

const load = async (reset = true) => {
  loading.value = true;
  error.value = '';
  try {
    if (reset) page.value = 1;
    const res = await catalogRepository.getProductGroups({ search: search.value, categoryId: categoryId.value, page: page.value, limit: PAGE_SIZE });
    groups.value = reset ? res.groups : [...groups.value, ...res.groups];
    total.value = res.total;
    // Prices depend on who is signed in; keep the cart preview in line.
    cart.refreshPrices(res.groups.flatMap((g) => g.variants));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const loadMore = () => {
  page.value += 1;
  void load(false);
};

watch(() => [search.value, categoryId.value], () => load());

onMounted(async () => {
  cart.load();
  // Neither the category bar nor the best sellers row is needed for the product list to show.
  const [loadedCategories, loadedBest] = await Promise.allSettled([
    catalogRepository.getCategories(),
    catalogRepository.getBestSellers(BEST_SELLER_COUNT),
  ]);
  if (loadedCategories.status === 'fulfilled') categories.value = loadedCategories.value;
  if (loadedBest.status === 'fulfilled') {
    bestSellers.value = loadedBest.value;
    cart.refreshPrices(loadedBest.value.flatMap((g) => g.variants));
  }
  await load();
});
</script>
