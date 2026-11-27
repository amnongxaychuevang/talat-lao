<template>
  <div class="w-full max-w-6xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('wishlist.title')" />

    <ProductGridSkeleton v-if="loading" :count="6" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <EmptyState v-else-if="!groups.length" class="panel" icon="heart" :message="$t('wishlist.empty')">
      <NuxtLink to="/" class="btn-primary hidden md:inline-flex">{{ $t('shop.back_home') }}</NuxtLink>
    </EmptyState>
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
      <ProductCard v-for="g in shown" :key="g.key" :group="g" @pick="picked = $event" />
    </div>

    <QtyModal :group="picked" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import ProductCard from '../../components/shop/ProductCard.vue';
import ProductGridSkeleton from '../../components/shop/ProductGridSkeleton.vue';
import QtyModal from '../../components/shop/QtyModal.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { ProductGroup } from '../../domain/models/Catalog';
import { useWishlist } from '../../composables/useWishlist';
import { useCartStore } from '../../application/stores/cart';
import { getErrorMessage } from '../../utils/errors';

// /account pages need a signed-in customer (middleware/auth.global.ts).
const { ids, has } = useWishlist();
const cart = useCartStore();
const groups = ref<ProductGroup[]>([]);
const loading = ref(true);
const error = ref('');
const picked = ref<ProductGroup | null>(null);
// Taking a ♡ off removes the card at once (no reload).
const shown = computed(() => groups.value.filter((g) => has(g)));

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getWishlist();
    ids.value = res.productIds;
    groups.value = res.groups;
    cart.refreshPrices(res.groups.flatMap((g) => g.variants));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  cart.load();
  void load();
});
</script>
