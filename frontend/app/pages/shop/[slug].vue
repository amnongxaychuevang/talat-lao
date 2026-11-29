<template>
  <div class="flex flex-col gap-3.5 sm:gap-5">
    <div v-if="shopError" class="panel py-16 text-center flex flex-col items-center gap-3">
      <AppIcon name="search" class="h-10 w-10 text-ink-subtle" />
      <p class="font-medium">{{ shopError }}</p>
      <NuxtLink to="/" class="btn-primary">{{ $t('shop.back_home') }}</NuxtLink>
    </div>

    <template v-else-if="shop">
      <!-- Shop Header -->
      <section class="panel overflow-hidden">
        <div
          v-if="shop.coverUrl"
          class="h-28 sm:h-40 w-full bg-cover bg-center border-b border-line"
          :style="{ backgroundImage: `url(${resolveUrl(shop.coverUrl)})` }"
        />
        <div class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary/10 text-primary-ink flex items-center justify-center font-bold text-lg sm:text-xl shrink-0 overflow-hidden border border-line">
              <img v-if="shop.logoUrl" :src="resolveUrl(shop.logoUrl) || undefined" alt="" class="w-full h-full object-cover" >
              <span v-else>{{ shop.name.slice(0, 1) }}</span>
            </div>
            <div class="min-w-0">
              <h1 class="text-base sm:text-xl font-bold text-ink truncate">{{ shop.name }}</h1>
              <p v-if="shop.rating?.count" class="text-xs text-ink-muted inline-flex items-center gap-1">
                <AppIcon name="star" class="h-3.5 w-3.5 text-amber-400" /><span class="font-semibold text-ink tnum">{{ shop.rating.average?.toFixed(1) }}</span> ({{ $t('reviews.count', { count: shop.rating.count }) }})
              </p>
              <p v-if="shop.phone || shop.province" class="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span v-if="shop.phone" class="tnum">{{ shop.phone }}</span>
                <span v-if="shop.province">{{ [shop.district, shop.province].filter(Boolean).join(', ') }}</span>
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <FollowShopButton :shop-id="shop.shopId" />
            <button
              v-if="!authStore.isStaff"
              type="button"
              class="btn-primary h-9 w-9 sm:w-auto px-0 sm:px-3 rounded-full sm:rounded text-xs"
              :aria-label="$t('chat.widget_button')"
              :title="$t('chat.widget_button')"
              @click="openShopChat(shop.shopId)"
            >
              <AppIcon name="chat" class="h-4 w-4" /><span class="hidden sm:inline">{{ $t('chat.widget_button') }}</span>
            </button>
            <NuxtLink to="/" class="btn-secondary h-9 px-3 text-xs hidden md:inline-flex">
              ← {{ $t('shop.back_home') }}
            </NuxtLink>
          </div>
        </div>
      </section>

      <!-- Shop Categories -->
      <ShopLives :shop-id="shop.shopId" />

      <section v-if="categories.length" :aria-label="$t('shop.categories')">
        <div class="flex gap-2 overflow-x-auto scrollbar-none pb-1">
          <button type="button" :class="chip(!categoryId)" @click="categoryId = undefined">{{ $t('shop.all_categories') }}</button>
          <button
            v-for="c in categories"
            :key="c.categoryId"
            type="button"
            :class="chip(categoryId === c.categoryId)"
            @click="categoryId = c.categoryId"
          >{{ pick(c.name, c.nameEn) }}</button>
        </div>
      </section>

      <!-- Products -->
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-lg font-bold">{{ $t('shop.all_products') }}</h2>
        <p class="text-sm text-ink-subtle tnum">{{ $t('shop.product_count', { count: total }) }}</p>
      </div>

      <ProductGridSkeleton v-if="loading && !groups.length" :count="12" />
      <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="loadProducts" />
      <EmptyState v-else-if="!groups.length" class="panel" icon="search" :message="$t('shop.no_products')" />
      <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
        <ProductCard v-for="g in groups" :key="g.key" :group="g" @pick="picked = $event" />
        <ProductGridSkeleton v-if="loading" :count="6" inline />
      </div>

      <div v-if="groups.length < total" ref="loadMoreEl" class="flex justify-center py-2">
        <button v-if="!loading" type="button" class="btn-secondary hidden md:inline-flex" @click="loadMore">{{ $t('shop.load_more') }}</button>
      </div>

      <ShopReviewsList :shop-id="shop.shopId" />

      <QtyModal :group="picked" :start-id="null" @close="picked = null" />
    </template>
  </div>
</template>

<script setup lang="ts">
import ShopReviewsList from '../../components/shop/ShopReviewsList.vue';
import ShopLives from '../../components/shop/ShopLives.vue';
import FollowShopButton from '../../components/shop/FollowShopButton.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ProductCard from '../../components/shop/ProductCard.vue';
import ProductGridSkeleton from '../../components/shop/ProductGridSkeleton.vue';
import QtyModal from '../../components/shop/QtyModal.vue';
import { shopRepository } from '../../infrastructure/api/ShopRepository';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { useCartStore } from '../../application/stores/cart';
import type { Category, ProductGroup } from '../../domain/models/Catalog';
import type { ShopSummary } from '../../domain/models/User';
import { useLocalized } from '../../composables/useLocalized';
import { useInfiniteScroll } from '../../composables/useInfiniteScroll';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { useShopChat } from '../../composables/useShopChat';
import { useAuthStore } from '../../application/stores/auth';
import { getErrorMessage } from '../../utils/errors';

const resolveUrl = useMediaUrl();

const route = useRoute();
const cart = useCartStore();
const authStore = useAuthStore();
const { openShopChat } = useShopChat();
const { pick } = useLocalized();
const slug = computed(() => String(route.params.slug || '').trim());

const shop = ref<ShopSummary | null>(null);
const shopError = ref('');
const categories = ref<Category[]>([]);
const categoryId = ref<number | undefined>(undefined);
const groups = ref<ProductGroup[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref('');
const picked = ref<ProductGroup | null>(null);

const chip = (active: boolean) => [
  'shrink-0 rounded-md border font-semibold transition-colors px-4 h-9 text-sm',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const loadProducts = async (reset = true) => {
  if (!shop.value) return;
  loading.value = true;
  error.value = '';
  try {
    if (reset) page.value = 1;
    const res = await catalogRepository.getProductGroups({
      shopId: shop.value.shopId,
      categoryId: categoryId.value,
      page: page.value,
      limit: 24,
    });
    groups.value = reset ? res.groups : [...groups.value, ...res.groups];
    total.value = res.total;
    cart.refreshPrices(res.groups.flatMap((g) => g.variants));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const loadMoreEl = ref<HTMLElement | null>(null);
const loadMore = () => {
  if (loading.value || groups.value.length >= total.value) return;
  page.value += 1;
  void loadProducts(false);
};
useInfiniteScroll(loadMoreEl, () => !loading.value && groups.value.length < total.value, loadMore);

watch(categoryId, () => void loadProducts(true));

onMounted(async () => {
  cart.load();
  try {
    shop.value = await shopRepository.getBySlug(slug.value);
    const [cats] = await Promise.all([
      catalogRepository.getCategories(false, shop.value.shopId),
      loadProducts(true),
    ]);
    categories.value = cats;
  } catch (err) {
    shopError.value = getErrorMessage(err, 'Shop not found');
  }
});
</script>
