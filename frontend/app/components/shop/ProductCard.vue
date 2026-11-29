<template>
  <!-- The card is one button; ♡ sits on the photo corner beside it (a button cannot hold a button) -->
  <div class="relative flex">
    <button
      type="button"
      :disabled="!group.inStock"
      :class="[
        'panel w-full text-left flex flex-col overflow-hidden transition-colors',
        group.inStock ? 'hover:border-primary cursor-pointer' : 'opacity-50 grayscale cursor-not-allowed',
      ]"
      :aria-label="group.inStock ? $t('shop.add_named', { name: displayName }) : $t('shop.sold_out_named', { name: displayName })"
      @click="onPick"
    >
      <div class="relative aspect-square w-full overflow-hidden bg-surface-2 flex items-center justify-center">
        <img v-if="image" :src="image" :alt="displayName" class="absolute inset-0 w-full h-full object-cover" loading="lazy">
        <AppIcon v-else name="image" class="h-10 w-10 text-ink-subtle" />
        <!-- Top left: sold out or rank; top right: promotion; bottom left: already in the cart -->
        <span v-if="!group.inStock" class="absolute top-2 left-2 badge-neutral">{{ $t('shop.sold_out') }}</span>
        <span v-else-if="rank" class="absolute top-2 left-2 card-flag bg-danger inline-flex items-center gap-1"><AppIcon name="fire" class="h-3 w-3 inline-block align-[-2px] shrink-0" />{{ $t('shop.best_rank', { rank }) }}</span>
        <span v-if="group.inStock && group.promo" class="absolute top-2 right-2 card-flag bg-warning">{{ $t('shop.promo_badge', { percent: group.promo.percentOff }) }}</span>
        <!-- Buy X get Y free: under the promotion flag when there is one -->
        <span v-if="group.inStock && group.deal" :class="['absolute right-2 card-flag bg-success', group.promo ? 'top-9' : 'top-2']">{{ $t('deal.badge', { buy: group.deal.buyQty, free: group.deal.freeQty }) }}</span>
        <span v-if="inCart" class="absolute bottom-2 left-2 badge-info tnum">{{ $t('shop.in_cart', { count: inCart }) }}</span>
      </div>
      <div class="p-2 sm:p-3 flex flex-col gap-0.5 sm:gap-1 flex-1">
        <div v-if="group.brand" class="hidden sm:flex items-center gap-1.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-ink-muted line-clamp-1">{{ group.brand }}</p>
        </div>
        <p class="text-xs sm:text-sm font-semibold leading-snug line-clamp-2">{{ displayName }}</p>
        <p v-if="optionsLabel" class="text-[11px] sm:text-xs text-ink-subtle line-clamp-1">{{ optionsLabel }}</p>
        <p v-if="group.rating?.count" class="flex items-center gap-1 text-[11px] sm:text-xs text-ink-muted">
          <StarRating :value="group.rating.average ?? 0" /><span class="tnum">{{ group.rating.average?.toFixed(1) }} ({{ group.rating.count }})</span>
        </p>
        <div class="mt-auto pt-0.5 sm:pt-0 flex items-end justify-between gap-1.5 sm:gap-2">
          <div class="min-w-0 flex-1">
            <!-- Flash sale: the promotion ends within two days, with the time left -->
            <p v-if="group.promo && isFlashSale(group.promo.endsAt)" class="text-[11px] font-semibold text-danger flex items-center gap-1"><AppIcon name="clock" class="h-3 w-3" /><Countdown :ends-at="group.promo.endsAt" /></p>
            <p v-if="group.promo" class="text-[11px] text-ink-subtle line-through tnum whitespace-nowrap truncate">{{ f.money(group.promo.regularMinPrice) }}</p>
            <p
              :class="[
                'font-bold tnum whitespace-nowrap truncate',
                group.minPrice === group.maxPrice ? 'text-sm sm:text-base' : 'text-xs sm:text-[13px]',
                group.promo ? 'text-danger' : 'text-primary-ink',
              ]"
            >
              {{ group.minPrice === group.maxPrice ? f.money(group.minPrice) : `${f.money(group.minPrice)}–${f.money(group.maxPrice)}` }}
            </p>
          </div>
          <p v-if="group.hasStepPrice" class="text-[11px] text-success font-semibold shrink-0">{{ $t('shop.has_step_price') }}</p>
        </div>
      </div>
    </button>
    <div class="pointer-events-none absolute inset-x-0 top-0 aspect-square">
      <WishlistButton :group="group" floating class="pointer-events-auto absolute bottom-2 right-2" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ProductGroup } from '../../domain/models/Catalog';
import { isFlashSale } from '../../domain/models/Sales';
import Countdown from './Countdown.vue';
import { useCartStore } from '../../application/stores/cart';
import { useFormat } from '../../composables/useFormat';
import { useThumbUrl } from '../../composables/useMediaUrl';
import { useLocalized } from '../../composables/useLocalized';
import { colorNameOf } from '../../domain/models/Catalog';
import StarRating from './StarRating.vue';
import WishlistButton from './WishlistButton.vue';

// rank: set on the "ຂາຍດີ" row only.
const props = defineProps<{ group: ProductGroup; rank?: number }>();
const emit = defineEmits<{ (e: 'pick', group: ProductGroup): void }>();

const onPick = () => {
  const pid = props.group.variants[0]?.productId;
  if (pid) {
    void navigateTo(`/product/${pid}`);
    return;
  }
  emit('pick', props.group);
};

const { t, locale } = useI18n();
const cart = useCartStore();
const f = useFormat();
const thumb = useThumbUrl();
// Cards load the small copy (480px), not the full photo.
const image = computed(() => thumb(props.group.imageUrl));
const { pick } = useLocalized();
const displayName = computed(() => pick(props.group.name, props.group.nameEn));
const inCart = computed(() => props.group.variants.reduce((n, v) => n + cart.qtyOf(v.productId), 0));

// "ຂາວ · ດຳ · M · L" for families; colour/size of the single product otherwise.
const optionsLabel = computed(() => {
  const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))];
  const colors = unique(props.group.variants.map((v) => v.color)).map((c) => colorNameOf(props.group.variants, c, locale.value === 'en'));
  const sizes = unique(props.group.variants.map((v) => v.size));
  if (props.group.variants.length === 1) return [...colors, ...sizes].join(' · ');
  return [colors.length > 1 ? t('shop.colors_count', { count: colors.length }) : colors[0], sizes.join(' · ')].filter(Boolean).join(' · ');
});
</script>

<style scoped lang="postcss">
.card-flag {
  @apply inline-flex items-center gap-1 px-2 py-0.5 rounded text-white text-[11px] font-bold leading-4 shadow-float;
}
</style>
