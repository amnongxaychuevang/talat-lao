<template>
  <div class="w-full max-w-6xl mx-auto flex flex-col gap-3.5 sm:gap-5 pb-16 md:pb-0">
    <!-- Breadcrumb: shop › category › product -->
    <nav class="flex items-center gap-1.5 text-xs sm:text-sm text-ink-muted min-w-0" :aria-label="$t('product_page.shop')">
      <BackButton :fallback="family?.categoryId ? categoryLink : '/'" />
      <NuxtLink to="/" class="hover:text-primary-ink shrink-0">{{ $t('product_page.shop') }}</NuxtLink>
      <template v-if="family?.category">
        <span aria-hidden="true">›</span>
        <NuxtLink :to="categoryLink" class="hover:text-primary-ink shrink-0">{{ pick(family.category, family.categoryEn) }}</NuxtLink>
      </template>
      <template v-if="family">
        <span aria-hidden="true">›</span>
        <span class="text-ink truncate">{{ familyName }}</span>
      </template>
    </nav>

    <div v-if="!family" class="panel py-16 text-center flex flex-col items-center gap-3">
      <AppIcon name="search" class="h-10 w-10 text-ink-subtle" />
      <p class="font-medium">{{ $t('product_page.not_found') }}</p>
      <NuxtLink to="/" class="btn-primary">{{ $t('product_page.back') }}</NuxtLink>
    </div>

    <template v-else>
      <!-- Photos and buying info on one white sheet -->
      <div class="panel p-3 sm:p-6 grid gap-4 sm:gap-6 md:grid-cols-2 lg:gap-10 items-start">
        <!-- Photos: swipeable horizontal gallery on mobile/desktop + thumbnails -->
        <section class="flex flex-col gap-3 md:sticky md:top-20">
          <div class="relative aspect-square rounded overflow-hidden bg-surface-2 select-none">
            <div
              v-if="photos.length"
              ref="galleryTrack"
              class="flex w-full h-full overflow-x-auto snap-x snap-mandatory scrollbar-none"
              @scroll.passive="onPhotoScroll"
            >
              <div
                v-for="(p, i) in photos"
                :key="p.url + i"
                class="w-full h-full shrink-0 snap-center"
              >
                <img :src="media(p.url)!" :alt="familyName" class="w-full h-full object-cover" :loading="i === 0 ? 'eager' : 'lazy'">
              </div>
            </div>
            <div v-else class="w-full h-full flex items-center justify-center">
              <AppIcon name="image" class="h-14 w-14 text-ink-subtle" />
            </div>
            <span v-if="promo && colorInStock" class="absolute top-3 right-3 z-10 px-2.5 py-1 rounded bg-warning text-white text-sm font-bold shadow-float">
              {{ $t('shop.promo_badge', { percent: promo.percentOff }) }}
            </span>
            <span
              v-if="photos.length > 1"
              class="absolute bottom-3 left-3 z-10 px-2.5 py-0.5 rounded-full bg-slate-900/60 text-white text-xs font-medium tnum pointer-events-none"
            >
              {{ photoIndex + 1 }} / {{ photos.length }}
            </span>
            <div class="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5" @click.stop>
              <WishlistButton :group="family" floating />
              <button
                type="button"
                class="h-9 w-9 rounded-full bg-surface/90 shadow-sm backdrop-blur hover:bg-surface inline-flex items-center justify-center text-ink-muted hover:text-primary-ink transition-colors"
                :aria-label="$t('product_page.share').replace(':', '')"
                :title="$t('product_page.share').replace(':', '')"
                @click="shareProduct"
              >
                <AppIcon name="external" class="h-5 w-5" />
              </button>
            </div>
          </div>
          <div v-if="photos.length > 1" class="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
            <button
              v-for="(p, i) in photos"
              :key="p.url"
              type="button"
              :class="['shrink-0 w-16 h-16 rounded border-2 overflow-hidden bg-surface-2', i === photoIndex ? 'border-primary' : 'border-transparent hover:border-line-strong']"
              :aria-label="$t('product_page.photo_n', { n: i + 1 })"
              @click="selectPhoto(i)"
            >
              <img :src="thumb(p.url)!" alt="" class="w-full h-full object-cover" loading="lazy">
            </button>
          </div>
        </section>

        <!-- Name, price, options, buy, delivery, share -->
        <section class="flex flex-col gap-3.5 sm:gap-5">
          <div class="flex flex-col gap-1.5 sm:gap-2">
            <div v-if="family.brand" class="flex flex-wrap items-center gap-2">
              <NuxtLink :to="{ path: '/', query: { brand: family.brand } }" class="text-xs font-semibold uppercase tracking-wide text-primary-ink hover:underline">{{ family.brand }}</NuxtLink>
            </div>
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h1 class="text-lg sm:text-2xl lg:text-3xl font-bold leading-snug">{{ familyName }}</h1>
              <div class="flex items-baseline gap-2 shrink-0">
                <p :class="['text-lg sm:text-2xl lg:text-3xl font-extrabold tnum', promo ? 'text-danger' : 'text-primary-ink']">{{ priceLabel }}</p>
                <p v-if="promo" class="text-xs sm:text-base text-ink-subtle line-through tnum">{{ f.money(promo.regularMinPrice) }}</p>
              </div>
            </div>
          </div>

          <!-- Promo / member / step-price / rating notes -->
          <div v-if="promo || family.deal || memberDiscount || family.hasStepPrice || family.rating?.count" class="flex flex-col gap-1 -mt-1.5">
            <!-- A promotion ending within two days counts down; later ones show the end date -->
            <p v-if="promo && isFlashSale(promo.endsAt)" class="text-xs sm:text-sm text-danger font-semibold flex items-center gap-1"><AppIcon name="clock" class="h-4 w-4" />{{ $t('flash.ends_in_label') }} <Countdown :ends-at="promo.endsAt" /></p>
            <p v-else-if="promo" class="text-xs sm:text-sm text-danger font-semibold inline-flex items-center gap-1"><AppIcon name="tag" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ $t('shop.promo_until', { date: f.dateTime(promo.endsAt) }) }}</p>
            <p v-if="family.deal" class="text-xs sm:text-sm text-success font-semibold inline-flex items-center gap-1"><AppIcon name="gift" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ $t('deal.product_note', { buy: family.deal.buyQty, free: family.deal.freeQty }) }}</p>
            <p v-if="memberDiscount" class="text-xs sm:text-sm text-warning font-semibold inline-flex items-center gap-1"><AppIcon name="badge" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ $t('shop.member_discount', { percent: memberDiscount }) }}</p>
            <p v-if="family.hasStepPrice" class="text-xs sm:text-sm text-ink-muted">{{ $t('shop.has_step_price') }}</p>
            <a v-if="family.rating?.count" href="#reviews" class="mt-0.5 inline-flex items-center gap-1 text-xs sm:text-sm text-ink-muted hover:text-primary-ink self-start">
              <StarRating :value="family.rating.average ?? 0" size="sm" />
              <span class="tnum font-semibold">{{ family.rating.average?.toFixed(1) }}</span>
              <span>{{ $t('reviews.count', { count: family.rating.count }) }}</span>
            </a>
          </div>

          <!-- Colours as photo swatches: picking one shows its photos, price and sizes -->
          <fieldset v-if="selectedColor" class="flex flex-col gap-2">
            <legend class="text-sm mb-2">
              <span class="text-ink-muted">{{ $t('shop.color') }}:</span> <span class="font-semibold">{{ colorText(selectedColor) }}</span>
              <span v-if="colors.length > 1" class="text-ink-subtle"> · {{ $t('shop.colors_count', { count: colors.length }) }}</span>
            </legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="c in colors"
                :key="c.name"
                type="button"
                :aria-pressed="c.name === selectedColor"
                :class="[
                  'flex items-center gap-2 rounded border-2 text-sm font-semibold transition-colors bg-surface',
                  c.photo ? 'h-12 pl-1 pr-3' : 'h-10 px-4',
                  c.name === selectedColor ? 'border-primary text-primary-ink' : 'border-line hover:border-line-strong',
                  c.inStock ? '' : 'opacity-50',
                ]"
                @click="pickColor(c.name)"
              >
                <!-- A photo swatch only when the colour has a photo -->
                <span v-if="c.photo" class="w-9 h-9 rounded overflow-hidden bg-surface-2 shrink-0">
                  <img :src="thumb(c.photo)!" alt="" class="w-full h-full object-cover" loading="lazy">
                </span>
                <span :class="c.inStock ? '' : 'line-through'">{{ colorText(c.name) }}</span>
              </button>
            </div>
          </fieldset>

          <!-- Sizes of the chosen colour (Free size, or M · L · 2XL …): picking one shows its stock and opens the popup on it -->
          <fieldset v-if="sizes.length" class="flex flex-col gap-2">
            <legend class="text-sm mb-2">
              <span class="text-ink-muted">{{ $t('shop.size') }}:</span> <span class="font-semibold">{{ selectedSize }}</span>
            </legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="sz in sizes"
                :key="sz.productId"
                type="button"
                :disabled="!sz.inStock"
                :aria-pressed="sz.productId === selectedSizeId"
                :class="[
                  'h-9 px-3 inline-flex items-center justify-center gap-1 rounded border-2 transition-colors whitespace-nowrap',
                  !sz.inStock ? 'border-line bg-surface-2 text-ink-subtle cursor-not-allowed'
                  : sz.productId === selectedSizeId ? 'border-primary bg-surface text-primary-ink' : 'border-line bg-surface hover:border-line-strong',
                ]"
                @click="selectedSizeId = sz.productId"
              >
                <!-- The size and its pieces left inline -->
                <span :class="['text-sm font-semibold', sz.inStock ? '' : 'line-through']">{{ sz.name }}:</span>
                <span class="text-xs font-normal text-ink-subtle tnum">
                  {{ sz.inStock ? $t('shop.cart_pieces', { count: f.number(stockOf(sz.productId)) }) : $t('shop.sold_out') }}
                </span>
              </button>
            </div>
          </fieldset>

          <template v-if="colorInStock && chosen">
            <!-- Quantity of the chosen variant, with its pieces left beside it (desktop; mobile adds 1 and adjusts in cart) -->
            <div class="hidden md:flex flex-wrap items-center gap-x-4 gap-y-2">
              <span class="text-sm text-ink-muted">{{ $t('shop.quantity') }}</span>
              <div class="flex items-center gap-2">
                <button type="button" class="btn-secondary h-9 w-9 shrink-0 px-0" :aria-label="$t('shop.less')" :disabled="qty <= 1" @click="qty -= 1">
                  <AppIcon name="minus" class="h-4 w-4" />
                </button>
                <input
                  v-model.number="qty"
                  type="number"
                  min="1"
                  :max="maxAdd"
                  inputmode="numeric"
                  class="input-field h-9 min-h-0 w-20 py-0 text-center text-base font-bold tnum"
                  :aria-label="$t('shop.quantity')"
                >
                <button type="button" class="btn-secondary h-9 w-9 shrink-0 px-0" :aria-label="$t('shop.more')" :disabled="qty >= maxAdd" @click="qty += 1">
                  <AppIcon name="plus" class="h-4 w-4" />
                </button>
              </div>
              <span class="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
                <span class="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                {{ $t('product_page.stock_left', { count: f.number(piecesLeft) }) }}
              </span>
            </div>

            <!-- Add to cart (stay here) / Buy now (add, then checkout): desktop inline, mobile fixed bottom bar -->
            <div class="hidden md:grid grid-cols-2 gap-3">
              <button type="button" class="btn-secondary h-9 border-primary text-primary-ink" :disabled="maxAdd < 1" @click="addToCart()">
                <AppIcon :name="justAdded ? 'check' : 'cart'" class="h-4 w-4" />{{ justAdded ? $t('product_page.added') : $t('shop.add_to_cart') }}
              </button>
              <button type="button" class="btn-primary h-9" :disabled="maxAdd < 1 && !inCart" @click="buyNow">
                {{ $t('product_page.buy_now') }}
              </button>
            </div>
            <p v-if="inCart" class="text-sm text-ink-muted -mt-2">
              {{ $t('shop.in_cart', { count: f.number(inCart) }) }} ·
              <NuxtLink to="/checkout" class="text-primary-ink font-semibold hover:underline">{{ $t('product_page.go_checkout') }}</NuxtLink>
            </p>
          </template>
          <template v-else>
            <p class="rounded border border-line bg-surface-2 px-4 py-3 text-center font-semibold text-ink-muted">
              {{ family.inStock ? $t('shop.option_sold_out') : $t('shop.sold_out') }}
            </p>
            <StockAlertForm v-if="alertProductId" :product-id="alertProductId" />
          </template>

          <!-- Description beside the photo, so the sheet has no empty corner -->
          <div v-if="familyDescription" class="border-t border-line pt-4">
            <h2 class="font-bold mb-2">{{ $t('product_page.details') }}</h2>
            <p class="text-sm leading-relaxed whitespace-pre-line">{{ familyDescription }}</p>
          </div>

          <!-- Shop actions row: direct Chat & Visit Shop on desktop under description (aligned right, without border line) -->
          <div v-if="family.shop" class="hidden md:flex items-center justify-end gap-2 pt-1">
            <button
              v-if="!authStore.isStaff"
              type="button"
              class="btn-secondary h-9 px-3 border-primary text-primary-ink text-xs"
              @click="openShopChat(family.shop.shopId, chosen?.productId)"
            >
              <AppIcon name="chat" class="h-4 w-4" />
              <span>{{ $t('chat.widget_button') }}</span>
            </button>
            <NuxtLink :to="`/shop/${family.shop.slug}`" class="btn-secondary h-9 px-3 text-xs">
              <AppIcon name="store" class="h-4 w-4" />
              <span>{{ $t('center.visit_shop') }}</span>
            </NuxtLink>
            <ReportProductButton v-if="!authStore.isStaff" :product-id="chosen?.productId ?? family.variants[0]!.productId" />
          </div>
        </section>
      </div>

      <!-- What buyers said (only customers who received the goods can write one) -->
      <section id="reviews" class="panel p-5 flex flex-col gap-4 scroll-mt-24">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-bold">{{ $t('reviews.title') }}</h2>
          <span v-if="reviews.summary.count" class="inline-flex items-center gap-2">
            <StarRating :value="reviews.summary.average ?? 0" size="md" />
            <span class="font-bold tnum">{{ reviews.summary.average?.toFixed(1) }}</span>
            <span class="text-sm text-ink-muted">{{ $t('reviews.count', { count: reviews.summary.count }) }}</span>
          </span>
        </div>
        <p v-if="!reviews.list.length" class="text-sm text-ink-muted">{{ $t('reviews.none') }}</p>
        <ul v-else class="flex flex-col divide-y divide-line">
          <li v-for="r in reviews.list" :key="r.reviewId" class="py-3 first:pt-0 flex flex-col gap-1">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <StarRating :value="r.rating" />
              <span class="font-semibold">{{ r.name }}</span>
              <span v-if="r.color || r.size" class="text-xs text-ink-subtle">{{ [colorText(r.color ?? ''), r.size].filter(Boolean).join(' · ') }}</span>
              <span class="text-xs text-ink-subtle ml-auto">{{ f.date(r.createdAt) }}</span>
            </div>
            <p v-if="r.comment" class="text-sm whitespace-pre-line break-words">{{ r.comment }}</p>
          </li>
        </ul>
        <p class="text-xs text-ink-subtle">{{ $t('reviews.who_can') }}</p>
      </section>

      <ProductQuestions :product-id="productId" />

      <!-- Other products in the same category -->
      <section v-if="related.length" class="flex flex-col gap-3">
        <div class="flex items-baseline justify-between gap-2">
          <!-- Bought on the same bills by other buyers; topped up with more from the shop -->
          <h2 class="text-lg font-bold">{{ related.some((g) => g.boughtTogether) ? $t('product_page.bought_together') : $t('product_page.related') }}</h2>
          <NuxtLink :to="categoryLink" class="text-sm text-primary-ink hover:underline">{{ $t('product_page.see_all') }}</NuxtLink>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <ProductCard v-for="g in related" :key="g.key" :group="g" @pick="picked = $event" />
        </div>
      </section>
    </template>

    <QtyModal :group="picked" :start-id="picked?.key === family?.key ? startId : null" @close="picked = null" />

    <!-- Sticky mobile bottom action bar (Chat / Buy now / Add to cart) -->
    <div
      v-if="family && colorInStock && chosen"
      class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2"
    >
      <button
        v-if="family.shop && !authStore.isStaff"
        type="button"
        class="flex flex-col items-center justify-center px-2.5 h-10 rounded-lg text-ink-muted hover:text-primary-ink hover:bg-surface-2 shrink-0"
        :aria-label="$t('chat.widget_button')"
        @click="openShopChat(family.shop.shopId, chosen?.productId)"
      >
        <AppIcon name="chat" class="h-5 w-5" />
        <span class="text-[10px] leading-tight">{{ $t('nav.chat') }}</span>
      </button>
      <button
        type="button"
        class="btn-secondary flex-1 h-10 min-h-0 border-primary text-primary-ink text-xs sm:text-sm"
        :disabled="maxAdd < 1"
        @click="addToCart()"
      >
        <AppIcon :name="justAdded ? 'check' : 'cart'" class="h-4 w-4 shrink-0" />
        <span class="truncate">{{ justAdded ? $t('product_page.added') : $t('shop.add_to_cart') }}</span>
      </button>
      <button
        type="button"
        class="btn-primary flex-1 h-10 min-h-0 text-xs sm:text-sm"
        :disabled="maxAdd < 1 && !inCart"
        @click="buyNow"
      >
        <span class="truncate">{{ $t('product_page.buy_now') }}</span>
      </button>
    </div>
  </div>
</template>
<script setup lang="ts">
import ProductQuestions from '../../components/shop/ProductQuestions.vue';
import ReportProductButton from '../../components/shop/ReportProductButton.vue';
import Countdown from '../../components/shop/Countdown.vue';
import { isFlashSale } from '../../domain/models/Sales';
import { computed, onMounted, ref, watch, reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductCard from '../../components/shop/ProductCard.vue';
import QtyModal from '../../components/shop/QtyModal.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { Product, ProductGroup, ProductReview, RatingSummary  } from '../../domain/models/Catalog';
import { percentOff, unitPriceFor, colorNameOf } from '../../domain/models/Catalog';
import { useCartStore } from '../../application/stores/cart';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl, useThumbUrl } from '../../composables/useMediaUrl';
import { useLocalized } from '../../composables/useLocalized';
import { useShop } from '../../composables/useShop';
import { useShopChat } from '../../composables/useShopChat';
import { useSiteUrl } from '../../composables/useSiteUrl';
import StarRating from '../../components/shop/StarRating.vue';
import WishlistButton from '../../components/shop/WishlistButton.vue';
import StockAlertForm from '../../components/shop/StockAlertForm.vue';
import { trackViewItem } from '../../composables/useAnalytics';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const f = useFormat();
const media = useMediaUrl();
const thumb = useThumbUrl();
const cart = useCartStore();
const authStore = useAuthStore();
const { openShopChat } = useShopChat();
const dialog = useDialog();

const productId = Number(route.params.id);
// Rendered on the server too, so the link preview on Facebook / WhatsApp has the name, price and photo.
const { data } = await useAsyncData(`product-${productId}`, () => catalogRepository.getProductFamily(productId).catch(() => null));
const family = computed(() => data.value?.group ?? null);
// Name and description in the shop's language (Lao when no English was written).
const { pick } = useLocalized();
const familyName = computed(() => (family.value ? pick(family.value.name, family.value.nameEn) : ''));
const familyDescription = computed(() => (family.value ? pick(family.value.description ?? '', family.value.descriptionEn) : ''));
const picked = ref<ProductGroup | null>(null);
const related = ref<ProductGroup[]>([]);
const RELATED_COUNT = 6;
const categoryLink = computed(() => ({ path: '/', query: { category: family.value?.categoryId ?? undefined } }));

const variants = computed(() => family.value?.variants ?? []);
const allPhotos = computed(() => family.value?.images ?? []);
const unique = (values: string[]) => [...new Set(values)];
const colorText = (c: string) => colorNameOf(variants.value, c, locale.value === 'en');
const inColor = (c: string) => variants.value.filter((v) => (v.color ?? '') === c);

// Opens on the shared variant's colour, so a link to the black one opens on black.
const shared = variants.value.find((v) => v.productId === productId) ?? variants.value.find((v) => v.inStock) ?? variants.value[0];
const selectedColor = ref(shared?.color ?? '');
const colorVariants = computed(() => inColor(selectedColor.value));
const colorInStock = computed(() => colorVariants.value.some((v) => v.inStock));

const colors = computed(() => unique(variants.value.map((v) => v.color ?? '')).map((name) => {
  const ids = new Set(inColor(name).map((v) => v.productId));
  return { name, inStock: inColor(name).some((v) => v.inStock), photo: allPhotos.value.find((p) => ids.has(p.productId))?.url ?? null };
}));
const sizes = computed(() => colorVariants.value.filter((v) => v.size).map((v) => ({ productId: v.productId, name: v.size!, inStock: v.inStock })));

// The chosen size: the shared variant when it is in this colour and in stock, else the colour's first size in stock.
const firstSizeId = (preferId: number | null) => {
  const list = sizes.value;
  return (list.find((s) => s.productId === preferId && s.inStock) ?? list.find((s) => s.inStock))?.productId ?? null;
};
const selectedSizeId = ref<number | null>(firstSizeId(productId));
const selectedSize = computed(() => sizes.value.find((s) => s.productId === selectedSizeId.value)?.name ?? '');
// What the price and stock describe: the chosen size, else the whole colour.
const shownVariants = computed(() => colorVariants.value.filter((v) => v.productId === selectedSizeId.value).length
  ? colorVariants.value.filter((v) => v.productId === selectedSizeId.value)
  : colorVariants.value);

// Pieces left per variant (product page only).
const stockOf = (id: number) => family.value?.stock?.find((s) => s.productId === id)?.qty ?? 0;

// Photos of the chosen colour (the shared variant's first); all photos when that colour has none.
const photos = computed(() => {
  const ids = new Set(colorVariants.value.map((v) => v.productId));
  const own = allPhotos.value.filter((p) => ids.has(p.productId));
  const list = own.length ? own : allPhotos.value;
  return [...list.filter((p) => p.productId === productId), ...list.filter((p) => p.productId !== productId)];
});
const photoIndex = ref(0);
const galleryTrack = ref<HTMLElement | null>(null);

function onPhotoScroll() {
  const el = galleryTrack.value;
  if (!el || !el.clientWidth) return;
  const idx = Math.round(el.scrollLeft / el.clientWidth);
  if (idx >= 0 && idx < photos.value.length) photoIndex.value = idx;
}

function selectPhoto(i: number) {
  photoIndex.value = i;
  const el = galleryTrack.value;
  if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
}

const pickColor = (c: string) => {
  selectedColor.value = c;
  photoIndex.value = 0;
  galleryTrack.value?.scrollTo({ left: 0 });
  selectedSizeId.value = firstSizeId(selectedSizeId.value);
};

// Price, promotion and member discount of the chosen size (or colour); the same rule as the cart for one piece.
const onePiece = (v: Product) => unitPriceFor(v.standardPrice, v.tiers, 1, v.promoPrice, v.memberDiscount);
const priceLabel = computed(() => {
  const prices = shownVariants.value.map(onePiece);
  if (!prices.length) return '';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? f.money(min) : `${f.money(min)} – ${f.money(max)}`;
});
const promo = computed(() => {
  const onPromo = shownVariants.value.filter((v) => v.promoPrice != null && v.promoEndsAt);
  if (!onPromo.length) return null;
  return {
    percentOff: Math.max(...onPromo.map((v) => percentOff(v.standardPrice, v.promoPrice!))),
    regularMinPrice: Math.min(...shownVariants.value.map((v) => v.standardPrice)),
    endsAt: onPromo.map((v) => v.promoEndsAt!).sort()[0]!,
  };
});
const memberDiscount = computed(() => colorVariants.value[0]?.memberDiscount ?? null);

// The picker opens on the chosen size; without sizes, on the colour's variant already in the cart, else its first in stock.
const startId = computed(() => selectedSizeId.value ?? (colorVariants.value.find((v) => cart.qtyOf(v.productId) > 0)
  ?? colorVariants.value.find((v) => v.inStock) ?? colorVariants.value[0])?.productId ?? null);

// Buying right here: the chosen variant, how many more fit on the shelf, and the quantity box.
const chosen = computed(() => variants.value.find((v) => v.productId === startId.value) ?? null);
// Sold out: the colour/size to be told about (the one picked, else the first of the picked colour).
const alertProductId = computed(() => chosen.value?.productId ?? inColor(selectedColor.value)[0]?.productId ?? variants.value[0]?.productId ?? null);
const piecesLeft = computed(() => (chosen.value ? stockOf(chosen.value.productId) : 0));
const inCart = computed(() => (chosen.value ? cart.qtyOf(chosen.value.productId) : 0));
const maxAdd = computed(() => Math.max(0, piecesLeft.value - inCart.value));
const qty = ref(1);
const validQty = computed(() => Math.min(Math.max(1, Math.floor(Number(qty.value) || 1)), Math.max(1, maxAdd.value)));
watch(() => chosen.value?.productId, () => { qty.value = 1; });

const justAdded = ref(false);
const addToCart = () => {
  if (chosen.value && maxAdd.value >= 1) {
    cart.setQty(chosen.value, inCart.value + validQty.value);
  }
  qty.value = 1;
  void router.push('/checkout');
};
// Buy now: add (unless the shelf is already all in the cart), then straight to checkout.
const buyNow = () => {
  if (maxAdd.value >= 1 && chosen.value) {
    cart.setQty(chosen.value, inCart.value + validQty.value);
  }
  qty.value = 1;
  void router.push('/checkout');
};
const pageUrl = useRequestURL().href;
const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(pageUrl);
    void dialog.success(t('product_page.copied'));
  } catch {
    void dialog.error(pageUrl);
  }
};
const shareProduct = async () => {
  if (import.meta.client && navigator.share) {
    try {
      await navigator.share({ title: familyName.value, url: window.location.href });
      return;
    } catch {
      // Cancelled or unsupported: fall back to copy link.
    }
  }
  await copyLink();
};

const { name: shopName } = useShop();
const siteUrl = useSiteUrl();
// One address per family (its lowest product id) so colours/sizes do not compete in search results.
const canonicalUrl = computed(() => (variants.value.length ? siteUrl(`/product/${Math.min(...variants.value.map((v) => v.productId))}`) : siteUrl(`/product/${productId}`)));
// Google's product card: name, photos, price range in kip, in stock or not.
const productJsonLd = computed(() => {
  const g = family.value;
  if (!g) return null;
  const images = allPhotos.value.map((p) => media(p.url)).filter(Boolean);
  const prices = g.variants.map((v) => v.price);
  const availability = g.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: familyName.value,
    description: familyDescription.value.slice(0, 5000) || undefined,
    image: images.length ? images : undefined,
    sku: g.variants[0]?.sku,
    brand: g.brand ? { '@type': 'Brand', name: g.brand } : undefined,
    category: pick(g.category ?? '', g.categoryEn) || undefined,
    offers: g.variants.length > 1
      ? { '@type': 'AggregateOffer', priceCurrency: 'LAK', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: g.variants.length, availability, url: canonicalUrl.value }
      : { '@type': 'Offer', priceCurrency: 'LAK', price: prices[0], availability, url: canonicalUrl.value },
    aggregateRating: g.rating?.count ? { '@type': 'AggregateRating', ratingValue: g.rating.average, reviewCount: g.rating.count, bestRating: 5, worstRating: 1 } : undefined,
  };
});
useHead({
  link: () => [{ rel: 'canonical', href: canonicalUrl.value }],
  script: () => (productJsonLd.value ? [{ type: 'application/ld+json', innerHTML: JSON.stringify(productJsonLd.value).replace(/</g, '\\u003c') }] : []),
});
// Link previews (Open Graph) for Facebook, WhatsApp and LINE.
useSeoMeta({
  title: () => (family.value ? familyName.value : t('product_page.not_found')),
  description: () => familyDescription.value.slice(0, 160) || undefined,
  ogType: 'website',
  ogTitle: () => (family.value ? `${familyName.value} · ${priceLabel.value}` : undefined),
  ogDescription: () => familyDescription.value.slice(0, 200) || shopName.value,
  ogImage: () => media((allPhotos.value.find((p) => p.productId === productId) ?? allPhotos.value[0])?.url) ?? undefined,
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
});

// Reviews load in the browser; the average is already in the page (for search engines too).
const reviews = reactive<{ summary: RatingSummary; list: ProductReview[] }>({ summary: { average: null, count: 0 }, list: [] });
const loadReviews = async () => {
  try {
    const res = await catalogRepository.getProductReviews(productId);
    reviews.summary = res.summary;
    reviews.list = res.reviews;
  } catch {
    // The rest of the page works without them.
  }
};
const loadRelated = async () => {
  if (!family.value) return;
  try {
    related.value = (await catalogRepository.getBoughtTogether(productId)).slice(0, RELATED_COUNT);
  } catch {
    // Non-critical
  }
};
onMounted(() => {
  cart.load();
  if (family.value) {
    cart.refreshPrices(family.value.variants);
    if (chosen.value) {
      trackViewItem({ productId: chosen.value.productId, name: familyName.value, price: chosen.value.price, qty: 1 });
    }
  }
  void loadReviews();
  void loadRelated();
});
</script>