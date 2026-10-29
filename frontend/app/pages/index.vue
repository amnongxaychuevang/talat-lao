<template>
  <div class="flex flex-col gap-6">
    <!-- Categories first, as the shop front -->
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

    <LoadingSpinner v-if="loading && !products.length" />
    <p v-else-if="error" class="panel p-6 text-center text-danger">{{ error }}</p>
    <div v-else-if="!products.length" class="panel py-16 text-center">
      <AppIcon name="search" class="h-10 w-10 mx-auto text-ink-subtle mb-3" />
      <p class="font-medium">{{ $t('shop.no_products') }}</p>
    </div>
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      <ProductCard v-for="p in products" :key="p.productId" :product="p" :in-cart="cart.qtyOf(p.productId)" @pick="picked = $event" />
    </div>

    <div v-if="products.length < total" class="flex justify-center">
      <button type="button" class="btn-secondary" :disabled="loading" @click="loadMore">{{ $t('shop.load_more') }}</button>
    </div>

    <QtyModal :product="picked" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProductCard from '../components/shop/ProductCard.vue';
import QtyModal from '../components/shop/QtyModal.vue';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useCartStore } from '../application/stores/cart';
import type { Category, Product } from '../domain/models/Catalog';
import { getErrorMessage } from '../utils/errors';

const PAGE_SIZE = 40;

const route = useRoute();
const router = useRouter();
const cart = useCartStore();

const categories = ref<Category[]>([]);
const products = ref<Product[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref('');
const picked = ref<Product | null>(null);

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
    const res = await catalogRepository.getProducts({ search: search.value, categoryId: categoryId.value, page: page.value, limit: PAGE_SIZE });
    products.value = reset ? res.products : [...products.value, ...res.products];
    total.value = res.total;
    // Prices depend on who is signed in; keep the cart preview in line.
    cart.refreshPrices(res.products);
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
  try {
    categories.value = await catalogRepository.getCategories();
  } catch {
    // The products still show without the category bar.
  }
  await load();
});
</script>
