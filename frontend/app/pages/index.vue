<template>
  <div class="flex flex-col gap-4 sm:gap-6 page-enter">
    <!-- Promotions across the top of the plain shop front (not while searching or filtering) -->
    <BannerSlider v-if="isPlainHome" />

    <!-- Categories: circular icon strip on plain home, compact chips when filtering -->
    <section id="categories" class="scroll-mt-20" :aria-label="$t('shop.categories')">
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-base sm:text-lg font-bold text-ink">{{ $t('shop.categories') }}</h2>
        <button
          v-if="isPlainHome"
          type="button"
          class="text-xs font-semibold text-primary-ink hover:underline"
          @click="scrollToProducts"
        >
          {{ $t('product_page.see_all') }}
        </button>
      </div>

      <!-- Circular category tiles (with circular skeletons while loading) -->
      <div class="flex gap-1.5 sm:gap-3 overflow-x-auto scrollbar-none pb-1 -mx-3 px-3 sm:mx-0 sm:px-0">
        <template v-if="initialMounting && !categories.length">
          <div
            v-for="n in 8"
            :key="`cat-skel-${n}`"
            class="shrink-0 w-16 sm:w-20 flex flex-col items-center gap-1.5"
            aria-hidden="true"
          >
            <span class="w-12 h-12 rounded-full skeleton" />
            <span class="w-11 h-2.5 rounded-full skeleton" />
          </div>
        </template>
        <template v-else>
          <button
            type="button"
            class="shrink-0 w-16 sm:w-20 flex flex-col items-center gap-1.5 text-center group"
            @click="categoryId ? pickCategory(undefined) : scrollToProducts()"
          >
            <span
              :class="[
                'w-12 h-12 rounded-full flex items-center justify-center border transition-all duration-200 group-hover:scale-105 group-active:scale-95',
                !categoryId
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-primary-soft text-primary-ink border-primary/20 group-hover:bg-primary group-hover:text-white',
              ]"
            >
              <AppIcon name="dashboard" class="h-5 w-5" />
            </span>
            <span :class="['text-[11px] sm:text-xs leading-tight line-clamp-2', !categoryId ? 'font-bold text-primary-ink' : 'font-medium text-ink']">
              {{ $t('shop.all_categories') }}
            </span>
          </button>
          <button
            v-for="c in categories"
            :key="c.categoryId"
            type="button"
            class="shrink-0 w-16 sm:w-20 flex flex-col items-center gap-1.5 text-center group"
            @click="pickCategory(categoryId === c.categoryId ? undefined : c.categoryId)"
          >
            <span
              :class="[
                'w-12 h-12 rounded-full bg-surface text-primary-ink font-bold text-base flex items-center justify-center shadow-xs overflow-hidden transition-all duration-200 group-hover:scale-105 group-active:scale-95',
                categoryId === c.categoryId ? 'border-2 border-primary ring-2 ring-primary/20' : 'border border-line-strong group-hover:border-primary group-hover:bg-primary-soft',
              ]"
            >
              <img
                v-if="categoryImage(c.categoryId)"
                :src="categoryImage(c.categoryId)!"
                :alt="pick(c.name, c.nameEn)"
                class="w-full h-full object-cover"
                loading="lazy"
              >
              <template v-else>{{ pick(c.name, c.nameEn).slice(0, 1) }}</template>
            </span>
            <span :class="['text-[11px] sm:text-xs leading-tight line-clamp-2', categoryId === c.categoryId ? 'font-bold text-primary-ink' : 'font-medium text-ink']">
              {{ pick(c.name, c.nameEn) }}
            </span>
          </button>
        </template>
      </div>

      <!-- Brands: inside a chosen category only, and only when there is a choice (2+ brands) -->
      <div v-if="showBrands" class="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 mt-2" :aria-label="$t('product.brand')">
        <span class="text-xs font-semibold text-ink-muted shrink-0">{{ $t('product.brand') }}:</span>
        <button type="button" :class="chip(!brand, true)" @click="pickBrand(undefined)">{{ $t('product.all_brands') }}</button>
        <button v-for="b in brands" :key="b" type="button" :class="chip(brand === b, true)" @click="pickBrand(b)">{{ b }}</button>
      </div>
    </section>

    <ProductGridSkeleton v-if="initialMounting" :count="12" />
    <template v-else>
      <!-- "ຂາຍດີ": what sold most lately, only on the plain shop front (not while searching or in a category) -->
      <section v-if="isPlainHome && bestSellers.length" :aria-label="$t('shop.best_sellers')">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base sm:text-xl font-bold">{{ $t('shop.best_sellers') }}</h2>
          <button
            type="button"
            class="text-xs font-semibold text-primary-ink hover:underline"
            @click="scrollToProducts"
          >
            {{ $t('product_page.see_all') }}
          </button>
        </div>
        <!-- Phones and tablets: one row that scrolls sideways; wide screens: five columns, six from xl (the sixth card hides below xl) -->
        <div
          ref="bestSellerTrack"
          style="perspective: 1000px;"
          class="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none py-2 -mx-3 px-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:py-0 lg:grid lg:grid-cols-5 xl:grid-cols-6 lg:overflow-visible"
          @scroll.passive="updateBestSeller3D"
          @pointerenter="onBestSellerPointerEnter"
          @pointerleave="onBestSellerPointerLeave"
          @touchstart.passive="onBestSellerTouchStart"
          @touchend.passive="onBestSellerTouchEnd"
          @touchcancel.passive="onBestSellerTouchEnd"
        >
          <ProductCard
            v-for="(g, i) in bestSellers"
            :key="g.key"
            :group="g"
            :rank="g.rank"
            :style="bestSellerCardStyle(i)"
            :class="[
              'w-36 sm:w-48 shrink-0 snap-center lg:w-auto will-change-transform',
              bestSeller3DAnimated ? 'transition-transform duration-200 ease-out' : '',
              { 'lg:hidden xl:flex': i === 5 },
            ]"
            @pick="picked = $event; pickedStartId = null"
          />
        </div>
      </section>

      <!-- Flash sale: promotions ending within two days, soonest first, with the time left on the first -->
      <section v-if="isPlainHome && flashGroups.length" :aria-label="$t('flash.title')" class="rounded-lg border border-danger-line bg-danger-soft/40 p-3 sm:p-4">
        <div class="flex flex-wrap items-center gap-2 mb-3">
          <h2 class="text-base sm:text-xl font-bold text-danger flex items-center gap-1.5"><AppIcon name="clock" class="h-5 w-5" />{{ $t('flash.title') }}</h2>
          <span class="text-sm text-danger">{{ $t('flash.ends_first') }} <Countdown :ends-at="flashGroups[0]!.promo!.endsAt" class="font-bold" /></span>
        </div>
        <div class="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none py-1 -mx-3 px-3 sm:mx-0 sm:px-0">
          <ProductCard
            v-for="g in flashGroups"
            :key="g.key"
            :group="g"
            class="w-36 sm:w-48 shrink-0 snap-start"
            @pick="picked = $event; pickedStartId = null"
          />
        </div>
      </section>

      <!-- Promotions / On Sale horizontal section -->
      <section v-if="isPlainHome && promoGroups.length" :aria-label="$t('shop.promo_section')">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base sm:text-xl font-bold inline-flex items-center gap-1.5"><AppIcon name="tag" class="h-5 w-5 text-danger inline-block align-[-2px] shrink-0" />{{ $t('shop.promo_section') }}</h2>
          <button
            type="button"
            class="text-xs font-semibold text-primary-ink hover:underline"
            @click="setQuery({ onSale: '1' })"
          >
            {{ $t('product_page.see_all') }}
          </button>
        </div>
        <div class="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none py-1 -mx-3 px-3 sm:mx-0 sm:px-0">
          <ProductCard
            v-for="g in promoGroups"
            :key="g.key"
            :group="g"
            class="w-36 sm:w-48 shrink-0 snap-start"
            @pick="picked = $event; pickedStartId = null"
          />
        </div>
      </section>

      <!-- Featured category horizontal carousels -->
      <template v-if="isPlainHome && categorySections.length">
        <section
          v-for="sec in categorySections"
          :key="sec.category.categoryId"
          :aria-label="pick(sec.category.name, sec.category.nameEn)"
        >
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-base sm:text-xl font-bold">{{ pick(sec.category.name, sec.category.nameEn) }}</h2>
            <button
              type="button"
              class="text-xs font-semibold text-primary-ink hover:underline"
              @click="pickCategory(sec.category.categoryId)"
            >
              {{ $t('product_page.see_all') }}
            </button>
          </div>
          <div class="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none py-1 -mx-3 px-3 sm:mx-0 sm:px-0">
            <ProductCard
              v-for="g in sec.groups"
              :key="g.key"
              :group="g"
              class="w-36 sm:w-48 shrink-0 snap-start"
              @pick="picked = $event; pickedStartId = null"
            />
          </div>
        </section>
      </template>

      <div ref="allProductsEl" class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 class="text-xl font-bold">
            <template v-if="search">{{ $t('shop.results_for', { search }) }}</template>
            <template v-else>{{ [activeCategory ? pick(activeCategory.name, activeCategory.nameEn) : null, brand].filter(Boolean).join(' · ') || $t('shop.all_products') }}</template>
          </h1>
          <p class="text-sm text-ink-subtle tnum">{{ $t('shop.product_count', { count: total }) }}</p>
        </div>

        <!-- Sort and filter: all kept in the address, so a filtered list can be shared or reloaded -->
        <div class="flex flex-wrap items-center gap-2" :aria-label="$t('shopFilter.label')">
          <select :value="filter.sort ?? 'recommended'" class="input-field w-auto h-9 min-h-0 py-0 text-sm" :aria-label="$t('shopFilter.sort')" @change="setQuery({ sort: ($event.target as HTMLSelectElement).value })">
            <option v-for="s in SHOP_SORTS" :key="s" :value="s">{{ $t(`shopFilter.sort_${s}`) }}</option>
          </select>
          <button type="button" :class="chip(!!filter.inStock)" :aria-pressed="!!filter.inStock" @click="setQuery({ inStock: filter.inStock ? undefined : '1' })">{{ $t('shopFilter.in_stock') }}</button>
          <button type="button" :class="chip(!!filter.onSale)" :aria-pressed="!!filter.onSale" @click="setQuery({ onSale: filter.onSale ? undefined : '1' })">{{ $t('shopFilter.on_sale') }}</button>
          <span class="hidden md:flex w-full items-center gap-1 sm:w-auto">
            <input v-model="priceInput.min" type="number" min="0" step="1000" inputmode="numeric" class="input-field min-w-0 flex-1 sm:w-24 sm:flex-none h-9 min-h-0 py-0 text-sm tnum" :placeholder="$t('shopFilter.min_price')" :aria-label="$t('shopFilter.min_price')" @change="applyPrice" @keydown.enter="applyPrice" >
            <span class="text-ink-subtle">–</span>
            <input v-model="priceInput.max" type="number" min="0" step="1000" inputmode="numeric" class="input-field min-w-0 flex-1 sm:w-24 sm:flex-none h-9 min-h-0 py-0 text-sm tnum" :placeholder="$t('shopFilter.max_price')" :aria-label="$t('shopFilter.max_price')" @change="applyPrice" @keydown.enter="applyPrice" >
          </span>
          <button v-if="filtered" type="button" class="btn-ghost h-9 px-2 text-sm" @click="clearFilters">{{ $t('shopFilter.clear') }}</button>
        </div>
      </div>

      <ProductGridSkeleton v-if="loading && !groups.length" :count="12" />
      <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!groups.length" class="panel" icon="search" :message="$t('shop.no_products')">
        <!-- Nothing matched: one click back to every product -->
        <button v-if="search || categoryId || brand || filtered" type="button" class="btn-secondary" @click="router.push({ query: {} })">
          {{ $t('shop.clear_search') }}
        </button>
      </EmptyState>
      <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
        <ProductCard v-for="g in groups" :key="g.key" :group="g" @pick="picked = $event; pickedStartId = null" />
        <ProductGridSkeleton v-if="loading" :count="6" inline />
      </div>

      <div v-if="groups.length < total" ref="loadMoreEl" class="flex justify-center py-2">
        <button v-if="!loading" type="button" class="btn-secondary hidden md:inline-flex" @click="loadMore">{{ $t('shop.load_more') }}</button>
      </div>
    </template>

    <QtyModal :group="picked" :start-id="pickedStartId" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductCard from '../components/shop/ProductCard.vue';
import ProductGridSkeleton from '../components/shop/ProductGridSkeleton.vue';
import QtyModal from '../components/shop/QtyModal.vue';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useCartStore } from '../application/stores/cart';
import { SHOP_SORTS, type Category, type ProductGroup, type RankedProductGroup, type ShopFilter, type ShopSort } from '../domain/models/Catalog';
import { getErrorMessage } from '../utils/errors';
import { useLocalized } from '../composables/useLocalized';
import { useInfiniteScroll } from '../composables/useInfiniteScroll';
import { useThumbUrl } from '../composables/useMediaUrl';
import { useShop } from '../composables/useShop';
import { useSiteUrl } from '../composables/useSiteUrl';
import BannerSlider from '../components/shop/BannerSlider.vue';
import Countdown from '../components/shop/Countdown.vue';
import { isFlashSale } from '../domain/models/Sales';

const { pick } = useLocalized();
const thumb = useThumbUrl();

const PAGE_SIZE = 24;

// Search engines: the plain shop front is the one address (filters and searches point back to it),
// and the shop with its search box as structured data.
const shop = useShop();
const siteUrl = useSiteUrl();
const { t: seoT } = useI18n();
useHead({
  link: [{ rel: 'canonical', href: siteUrl('/') }],
  script: [{
    type: 'application/ld+json',
    innerHTML: () => JSON.stringify([
      { '@context': 'https://schema.org', '@type': 'Organization', name: shop.name.value, url: siteUrl('/'), logo: shop.logo.value || undefined },
      {
        '@context': 'https://schema.org', '@type': 'WebSite', name: shop.name.value, url: siteUrl('/'),
        potentialAction: { '@type': 'SearchAction', target: `${siteUrl('/')}?search={search_term_string}`, 'query-input': 'required name=search_term_string' },
      },
    ]).replace(/</g, '\\u003c'),
  }],
});
// Fallbacks so a shared link always has a summary and a picture, even before the platform profile is filled in.
useSeoMeta({
  description: () => shop.tagline.value || seoT('seo.home_description'),
  ogDescription: () => shop.tagline.value || seoT('seo.home_description'),
  ogTitle: () => shop.name.value,
  ogUrl: siteUrl('/'),
  ogImage: () => shop.logo.value || siteUrl('/icon-512.png'),
  twitterCard: 'summary',
});
// One full row: five columns on a laptop, six on a wide screen.
const BEST_SELLER_COUNT = 6;

const route = useRoute();
const router = useRouter();
const cart = useCartStore();

const categories = ref<Category[]>([]);
const brands = ref<string[]>([]);
const groups = ref<ProductGroup[]>([]);
const bestSellers = ref<RankedProductGroup[]>([]);
const promoGroups = ref<ProductGroup[]>([]);
// The promotions about to end become the flash sale (same data: a promotion with its end time).
const flashGroups = computed(() => promoGroups.value
  .filter((g) => g.promo && isFlashSale(g.promo.endsAt))
  .sort((a, b) => new Date(a.promo!.endsAt).getTime() - new Date(b.promo!.endsAt).getTime()));
const categorySections = ref<{ category: Category; groups: ProductGroup[] }[]>([]);
const allProductsEl = ref<HTMLElement | null>(null);
const total = ref(0);
const page = ref(1);
const loading = ref(true);
const error = ref('');
const picked = ref<ProductGroup | null>(null);
const pickedStartId = ref<number | null>(null);

const search = computed(() => String(route.query.search ?? '').trim());
const categoryId = computed(() => (route.query.category ? Number(route.query.category) : undefined));
const brand = computed(() => String(route.query.brand ?? '').trim() || undefined);
// Sort and filter from the address; anything unknown is left out.
const money = (v: unknown) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
};
const filter = computed<ShopFilter>(() => ({
  sort: SHOP_SORTS.includes(route.query.sort as ShopSort) ? (route.query.sort as ShopSort) : undefined,
  inStock: route.query.inStock === '1',
  onSale: route.query.onSale === '1',
  minPrice: money(route.query.min),
  maxPrice: money(route.query.max),
}));
const filtered = computed(() => {
  const f = filter.value;
  return !!(f.sort || f.inStock || f.onSale || f.minPrice != null || f.maxPrice != null);
});
const isPlainHome = computed(() => !search.value && !categoryId.value && !brand.value && !filtered.value);
const scrollToProducts = () => allProductsEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const categoryImageMap = computed(() => {
  const map = new Map<number, string>();
  const register = (list: ProductGroup[]) => {
    for (const g of list) {
      if (g.categoryId && g.imageUrl && !map.has(g.categoryId)) {
        const url = thumb(g.imageUrl);
        if (url) map.set(g.categoryId, url);
      }
    }
  };
  for (const sec of categorySections.value) register(sec.groups);
  register(groups.value);
  register(bestSellers.value);
  register(promoGroups.value);
  return map;
});
const categoryImage = (id: number) => categoryImageMap.value.get(id) ?? null;
const priceInput = reactive({ min: '' as string | number, max: '' as string | number });
watch(filter, (f) => { priceInput.min = f.minPrice ?? ''; priceInput.max = f.maxPrice ?? ''; }, { immediate: true });

const setQuery = (patch: Record<string, string | undefined>) => {
  const query: Record<string, unknown> = { ...route.query, ...patch };
  if (query.sort === 'recommended') delete query.sort;
  router.replace({ query: query as never });
};
const applyPrice = () => {
  let min = money(priceInput.min);
  let max = money(priceInput.max);
  // Typed the wrong way round: swap rather than show nothing.
  if (min != null && max != null && min > max) [min, max] = [max, min];
  setQuery({ min: min != null ? String(min) : undefined, max: max != null ? String(max) : undefined });
};
const clearFilters = () => setQuery({ sort: undefined, inStock: undefined, onSale: undefined, min: undefined, max: undefined });

const activeCategory = computed(() => categories.value.find((c) => c.categoryId === categoryId.value));

// small: the brand row, a step quieter than the categories.
const chip = (active: boolean, small = false) => [
  'shrink-0 rounded-md border font-semibold transition-colors',
  small ? 'px-3 h-8 text-xs' : 'px-4 h-9 text-sm',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
];

const pickCategory = (id: number | undefined) => {
  // Brands belong to a category: a new category starts without one.
  router.push({ query: { ...route.query, category: id || undefined, brand: undefined } });
};

// The brands of the chosen category (none on the plain shop front).
const showBrands = computed(() => !!categoryId.value && (brands.value.length >= 2 || !!brand.value));
watch(categoryId, async (id) => {
  brands.value = id ? await catalogRepository.getBrands(id).catch(() => []) : [];
});

const pickBrand = (b: string | undefined) => {
  router.push({ query: { ...route.query, brand: b || undefined } });
};

const initialMounting = ref(true);

const load = async (reset = true) => {
  loading.value = true;
  error.value = '';
  try {
    if (reset) page.value = 1;
    const res = await catalogRepository.getProductGroups({ search: search.value, categoryId: categoryId.value, brand: brand.value, ...filter.value, page: page.value, limit: PAGE_SIZE });
    groups.value = reset ? res.groups : [...groups.value, ...res.groups];
    total.value = res.total;
    // Prices depend on who is signed in; keep the cart preview in line.
    cart.refreshPrices(res.groups.flatMap((g) => g.variants));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    if (!initialMounting.value) {
      loading.value = false;
    }
  }
};

const loadMoreEl = ref<HTMLElement | null>(null);
const loadMore = () => {
  if (loading.value || groups.value.length >= total.value) return;
  page.value += 1;
  void load(false);
};
useInfiniteScroll(loadMoreEl, () => !loading.value && groups.value.length < total.value, loadMore);

watch(() => [search.value, categoryId.value, brand.value, JSON.stringify(filter.value)], () => load());

const bestSellerTrack = ref<HTMLElement | null>(null);
const bestSellerHovered = ref(false);
const bestSellerTouching = ref(false);
let bestSellerPauseUntil = 0;
const bestSeller3DAnimated = ref(false);
const bestSellerTransforms = ref<Record<number, string>>({});
let bestSellerTimer: ReturnType<typeof setInterval> | null = null;
let bestSellerDir = 1;

function onBestSellerPointerEnter(e: PointerEvent) {
  if (e.pointerType === 'mouse') bestSellerHovered.value = true;
}

function onBestSellerPointerLeave(e: PointerEvent) {
  if (e.pointerType === 'mouse') bestSellerHovered.value = false;
}

function onBestSellerTouchStart() {
  bestSellerTouching.value = true;
  bestSellerPauseUntil = Date.now() + 4000;
}

function onBestSellerTouchEnd() {
  bestSellerTouching.value = false;
  bestSellerPauseUntil = Date.now() + 3500;
}

function updateBestSeller3D() {
  const el = bestSellerTrack.value;
  if (!el || el.scrollWidth <= el.clientWidth + 4) {
    bestSellerTransforms.value = {};
    return;
  }
  const center = el.scrollLeft + el.clientWidth / 2;
  const next: Record<number, string> = {};
  Array.from(el.children).forEach((child, idx) => {
    const card = child as HTMLElement;
    const cardCenter = card.offsetLeft + card.offsetWidth / 2;
    const ratio = Math.max(-1.5, Math.min(1.5, (cardCenter - center) / (el.clientWidth * 0.55)));
    const rotateY = (-ratio * 18).toFixed(2);
    const scale = Math.max(0.88, 1 - Math.abs(ratio) * 0.08).toFixed(3);
    next[idx] = `rotateY(${rotateY}deg) scale(${scale})`;
  });
  bestSellerTransforms.value = next;
}

function bestSellerCardStyle(idx: number) {
  const transform = bestSellerTransforms.value[idx];
  return transform ? { transform, transformStyle: 'preserve-3d' as const } : undefined;
}

function stepBestSellers() {
  const el = bestSellerTrack.value;
  if (!el || bestSellerHovered.value || bestSellerTouching.value || Date.now() < bestSellerPauseUntil) return;
  if (el.scrollWidth <= el.clientWidth + 4) return;
  const firstCard = el.firstElementChild as HTMLElement | null;
  const step = (firstCard?.offsetWidth || 144) + 12;
  const maxScroll = el.scrollWidth - el.clientWidth;
  if (bestSellerDir === 1 && el.scrollLeft >= maxScroll - 8) {
    bestSellerDir = -1;
  } else if (bestSellerDir === -1 && el.scrollLeft <= 8) {
    bestSellerDir = 1;
  }
  const target = Math.max(0, Math.min(maxScroll, el.scrollLeft + bestSellerDir * step));
  el.scrollTo({ left: target, behavior: 'smooth' });
}

onMounted(async () => {
  cart.load();
  bestSellerTimer = setInterval(stepBestSellers, 2800);
  window.addEventListener('resize', updateBestSeller3D, { passive: true });
  // Fetch categories, best sellers, promos, brands, and the first page of products in parallel.
  const [loadedCategories, loadedBest, loadedBrands, loadedPromos] = await Promise.allSettled([
    catalogRepository.getCategories(),
    catalogRepository.getBestSellers(BEST_SELLER_COUNT),
    categoryId.value ? catalogRepository.getBrands(categoryId.value) : Promise.resolve([] as string[]),
    catalogRepository.getProductGroups({ onSale: true, limit: 10 }),
    load(),
  ]);

  let nextSections: { category: Category; groups: ProductGroup[] }[] = [];
  if (loadedCategories.status === 'fulfilled') {
    const featured = loadedCategories.value.slice(0, 4);
    const sectionResults = await Promise.allSettled(
      featured.map(async (category) => {
        const res = await catalogRepository.getProductGroups({ categoryId: category.categoryId, limit: 8 });
        return { category, groups: res.groups };
      }),
    );
    nextSections = sectionResults
      .filter((r): r is PromiseFulfilledResult<{ category: Category; groups: ProductGroup[] }> => r.status === 'fulfilled' && r.value.groups.length > 0)
      .map((r) => r.value);
  }

  // Commit all home sections in a single synchronous tick so cards never shift or resize after loading
  if (loadedCategories.status === 'fulfilled') categories.value = loadedCategories.value;
  if (loadedBrands.status === 'fulfilled') brands.value = loadedBrands.value;
  if (loadedPromos.status === 'fulfilled') {
    promoGroups.value = loadedPromos.value.groups;
    cart.refreshPrices(loadedPromos.value.groups.flatMap((g) => g.variants));
  }
  if (loadedBest.status === 'fulfilled') {
    bestSellers.value = loadedBest.value;
    cart.refreshPrices(loadedBest.value.flatMap((g) => g.variants));
  }
  categorySections.value = nextSections;
  initialMounting.value = false;
  loading.value = false;
  await nextTick();
  updateBestSeller3D();
  requestAnimationFrame(() => {
    bestSeller3DAnimated.value = true;
  });
});

onBeforeUnmount(() => {
  if (bestSellerTimer) {
    clearInterval(bestSellerTimer);
    bestSellerTimer = null;
  }
  window.removeEventListener('resize', updateBestSeller3D);
});
</script>
