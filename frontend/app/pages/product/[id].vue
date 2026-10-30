<template>
  <div class="flex flex-col gap-5">
    <NuxtLink to="/" class="btn-ghost self-start px-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>

    <div v-if="!family" class="panel py-16 text-center flex flex-col items-center gap-3">
      <AppIcon name="search" class="h-10 w-10 text-ink-subtle" />
      <p class="font-medium">{{ $t('product_page.not_found') }}</p>
      <NuxtLink to="/" class="btn-primary">{{ $t('product_page.back') }}</NuxtLink>
    </div>

    <template v-else>
      <div class="grid gap-6 md:grid-cols-2 items-start">
        <!-- Photos: the main one large, the rest as thumbnails -->
        <section class="flex flex-col gap-3">
          <div class="relative panel aspect-square overflow-hidden bg-surface-2 flex items-center justify-center">
            <img v-if="mainPhoto" :src="mainPhoto" :alt="family.name" class="w-full h-full object-cover">
            <AppIcon v-else name="image" class="h-14 w-14 text-ink-subtle" />
            <span v-if="family.promo && family.inStock" class="absolute top-3 right-3 px-2.5 py-1 rounded bg-warning text-white text-sm font-bold shadow-float">
              {{ $t('shop.promo_badge', { percent: family.promo.percentOff }) }}
            </span>
          </div>
          <div v-if="photos.length > 1" class="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
            <button
              v-for="(p, i) in photos"
              :key="p.url"
              type="button"
              :class="['shrink-0 w-16 h-16 rounded border-2 overflow-hidden bg-surface-2', i === photoIndex ? 'border-primary' : 'border-transparent hover:border-line-strong']"
              :aria-label="$t('product_page.photo_n', { n: i + 1 })"
              @click="photoIndex = i"
            >
              <img :src="media(p.url)!" alt="" class="w-full h-full object-cover" loading="lazy">
            </button>
          </div>
        </section>

        <!-- Name, price, options, buy, share -->
        <section class="flex flex-col gap-4">
          <div>
            <p v-if="family.category" class="text-xs font-semibold text-ink-muted uppercase tracking-wide">{{ family.category }}</p>
            <h1 class="text-2xl font-bold leading-snug">{{ family.name }}</h1>
          </div>

          <div>
            <p v-if="family.promo" class="text-sm text-ink-subtle line-through tnum">{{ f.money(family.promo.regularMinPrice) }}</p>
            <p :class="['text-3xl font-extrabold tnum', family.promo ? 'text-danger' : 'text-primary-ink']">{{ priceLabel }}</p>
            <p v-if="family.promo" class="text-sm text-danger font-semibold mt-1">🏷️ {{ $t('shop.promo_until', { date: f.dateTime(family.promo.endsAt) }) }}</p>
            <p v-if="memberDiscount" class="text-sm text-warning font-semibold mt-1">🎖️ {{ $t('shop.member_discount', { percent: memberDiscount }) }}</p>
          </div>

          <dl v-if="colors.length || sizes.length" class="text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <template v-if="colors.length">
              <dt class="text-ink-muted">{{ $t('shop.color') }}</dt>
              <dd>{{ colors.join(' · ') }}</dd>
            </template>
            <template v-if="sizes.length">
              <dt class="text-ink-muted">{{ $t('shop.size') }}</dt>
              <dd>{{ sizes.join(' · ') }}</dd>
            </template>
          </dl>

          <button v-if="family.inStock" type="button" class="btn-primary h-12 text-base" @click="picked = family">
            <AppIcon name="cart" class="h-5 w-5" />{{ $t('product_page.choose') }}
          </button>
          <p v-else class="rounded border border-line bg-surface-2 px-4 py-3 text-center font-semibold text-ink-muted">{{ $t('shop.sold_out') }}</p>

          <!-- Share: Facebook, WhatsApp, copy link -->
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <span class="text-sm text-ink-muted">{{ $t('product_page.share') }}</span>
            <a :href="facebookShare" target="_blank" rel="noopener" class="btn-secondary px-3">Facebook</a>
            <a :href="whatsappShare" target="_blank" rel="noopener" class="btn-secondary px-3">WhatsApp</a>
            <button type="button" class="btn-ghost px-3" @click="copyLink">{{ $t('product_page.copy_link') }}</button>
          </div>
        </section>
      </div>

      <section v-if="family.description" class="panel p-5">
        <h2 class="font-bold mb-2">{{ $t('product_page.details') }}</h2>
        <p class="text-sm leading-relaxed whitespace-pre-line">{{ family.description }}</p>
      </section>
    </template>

    <QtyModal :group="picked" @close="picked = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import QtyModal from '../../components/shop/QtyModal.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { ProductGroup } from '../../domain/models/Catalog';
import { useCartStore } from '../../application/stores/cart';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';

const route = useRoute();
const { t } = useI18n();
const f = useFormat();
const media = useMediaUrl();
const cart = useCartStore();
const dialog = useDialog();

const productId = Number(route.params.id);
// Rendered on the server too, so the link preview on Facebook / WhatsApp has the name, price and photo.
const { data } = await useAsyncData(`product-${productId}`, () => catalogRepository.getProductFamily(productId).catch(() => null));
const family = computed(() => data.value?.group ?? null);
const picked = ref<ProductGroup | null>(null);

// The shared variant's own photo first, so a link to the black one opens on black.
const photos = computed(() => {
  const all = family.value?.images ?? [];
  return [...all.filter((p) => p.productId === productId), ...all.filter((p) => p.productId !== productId)];
});
const photoIndex = ref(0);
const mainPhoto = computed(() => media(photos.value[photoIndex.value]?.url));

const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))];
const colors = computed(() => unique(family.value?.variants.map((v) => v.color) ?? []));
const sizes = computed(() => unique(family.value?.variants.map((v) => v.size) ?? []));
const memberDiscount = computed(() => family.value?.variants[0]?.memberDiscount ?? null);
const priceLabel = computed(() => {
  const g = family.value;
  if (!g) return '';
  return g.minPrice === g.maxPrice ? f.money(g.minPrice) : `${f.money(g.minPrice)} – ${f.money(g.maxPrice)}`;
});

const pageUrl = useRequestURL().href;
const facebookShare = computed(() => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`);
const whatsappShare = computed(() => `https://wa.me/?text=${encodeURIComponent(`${family.value?.name ?? ''} ${priceLabel.value}\n${pageUrl}`)}`);
const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(pageUrl);
    void dialog.success(t('product_page.copied'));
  } catch {
    void dialog.error(pageUrl);
  }
};

// Link previews (Open Graph) for Facebook, WhatsApp and LINE.
useSeoMeta({
  title: () => family.value?.name ?? t('product_page.not_found'),
  description: () => (family.value?.description ?? '').slice(0, 160) || undefined,
  ogType: 'website',
  ogTitle: () => (family.value ? `${family.value.name} · ${priceLabel.value}` : undefined),
  ogDescription: () => (family.value?.description ?? '').slice(0, 200) || t('layout.brand'),
  ogImage: () => media(photos.value[0]?.url) ?? undefined,
  ogUrl: pageUrl,
  twitterCard: 'summary_large_image',
});

onMounted(() => {
  cart.load();
  // Prices depend on who is signed in; keep the cart preview in line.
  if (family.value) cart.refreshPrices(family.value.variants);
});
</script>
