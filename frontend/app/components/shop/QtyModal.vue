<template>
  <AppModal :open="!!group" :title="group ? pick(group.name, group.nameEn) : ''" size="sm" @update:open="close">
    <form v-if="group && product" id="qty-form" class="flex flex-col gap-3 sm:gap-4" @submit.prevent="confirm">
      <!-- Selected variant thumbnail & unit price -->
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-lg bg-surface-2 overflow-hidden shrink-0 flex items-center justify-center border border-line">
          <img v-if="thumb(product.imageUrl)" :src="thumb(product.imageUrl)!" :alt="pick(group.name, group.nameEn)" class="w-full h-full object-cover">
          <AppIcon v-else name="image" class="h-5 w-5 text-ink-subtle" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-base font-bold text-primary-ink tnum">{{ f.money(unit) }}</p>
          <p class="text-xs text-ink-muted truncate">{{ [product.color ? colorText(product.color) : null, product.size].filter(Boolean).join(' · ') }}</p>
        </div>
      </div>
      <!-- Colour, then size: only the sizes that exist in the chosen colour -->
      <fieldset v-if="colors.length > 1" class="flex flex-col gap-1.5">
        <legend class="text-sm font-semibold mb-1.5">{{ $t('shop.color') }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="c in colors"
            :key="c"
            type="button"
            :class="option(color === c, colorInStock(c))"
            :aria-pressed="color === c"
            @click="pickColor(c)"
          >{{ colorText(c) }}</button>
        </div>
      </fieldset>
      <fieldset v-if="sizes.length > 1 || (sizes.length === 1 && group.variants.length > 1 && colors.length <= 1)" class="flex flex-col gap-1.5">
        <legend class="text-sm font-semibold mb-1.5">{{ $t('shop.size') }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="v in sizeChoices"
            :key="v.productId"
            type="button"
            :disabled="!v.inStock"
            :class="option(product.productId === v.productId, v.inStock)"
            :aria-pressed="product.productId === v.productId"
            @click="selectedId = v.productId"
          >{{ v.size || '—' }}</button>
        </div>
      </fieldset>
      <p v-if="!product.inStock" class="text-sm font-semibold text-danger">{{ $t('shop.option_sold_out') }}</p>

      <!-- Running promotion for this colour/size: price before, price now, until when -->
      <div v-if="product.promoPrice != null && product.promoEndsAt" class="rounded border border-danger-line bg-danger-soft px-3 py-2 text-sm flex flex-wrap items-center justify-between gap-2">
        <span class="font-semibold text-danger">
          <AppIcon name="tag" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" /> {{ $t('shop.promo_badge', { percent: percentOff(product.standardPrice, product.promoPrice) }) }}
          <span class="ml-1 line-through font-normal text-ink-subtle tnum">{{ f.money(product.standardPrice) }}</span>
          <span class="ml-1 tnum">{{ f.money(product.promoPrice) }}</span>
        </span>
        <span class="text-xs text-ink-muted">{{ $t('shop.promo_until', { date: f.dateTime(product.promoEndsAt) }) }}</span>
      </div>

      <!-- Regular customer: their percent is already in the price shown -->
      <p v-if="product.memberDiscount" class="rounded border border-warning-line bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">
        <AppIcon name="badge" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" /> {{ $t('shop.member_discount', { percent: product.memberDiscount }) }}
      </p>

      <div v-if="product.tiers.length" class="rounded border border-success-line bg-success-soft px-3 py-2 text-sm">
        <p class="font-semibold text-success mb-1">{{ $t('shop.your_prices') }}</p>
        <ul class="space-y-0.5 tnum">
          <li v-for="tier in sortedTiers" :key="tier.minQty" class="flex justify-between gap-4">
            <span>{{ $t('shop.from_qty', { qty: tier.minQty }) }}</span>
            <span class="font-semibold">{{ f.money(tier.price) }}</span>
          </li>
        </ul>
      </div>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('shop.quantity') }}</span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary h-9 w-9 shrink-0 px-0" :aria-label="$t('shop.less')" @click="qty = Math.max(1, qty - 1)">
            <AppIcon name="minus" class="h-4 w-4" />
          </button>
          <input ref="qtyInput" v-model.number="qty" type="number" min="1" inputmode="numeric" class="input-field h-9 min-h-0 py-0 text-center text-base font-bold tnum" required>
          <button type="button" class="btn-secondary h-9 w-9 shrink-0 px-0" :aria-label="$t('shop.more')" @click="qty += 1">
            <AppIcon name="plus" class="h-4 w-4" />
          </button>
        </div>
      </label>

      <div class="flex items-center justify-between text-sm">
        <span class="text-ink-muted">{{ $t('shop.unit_price') }} {{ f.money(unit) }}</span>
        <span class="text-lg font-bold text-primary-ink tnum">{{ f.money(unit * validQty) }}</span>
      </div>

      <!-- The product page: more photos, the description, and a link to share -->
      <NuxtLink v-if="!onProductPage" :to="`/product/${product.productId}`" class="self-start text-sm font-semibold text-primary-ink hover:underline" @click="close">
        {{ $t('product_page.open') }} →
      </NuxtLink>
    </form>

    <template #footer>
      <button v-if="current" type="button" class="btn-ghost text-danger mr-auto" @click="remove"><AppIcon name="trash" class="h-4 w-4" />{{ $t('shop.remove') }}</button>
      <button type="button" class="btn-secondary" @click="close"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
      <button type="submit" form="qty-form" class="btn-primary" :disabled="validQty < 1 || !product?.inStock">
        <AppIcon name="cart" class="h-4 w-4" />{{ current ? $t('shop.update_cart') : $t('shop.add_to_cart') }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { Product, ProductGroup } from '../../domain/models/Catalog';
import { percentOff, unitPriceFor, colorNameOf } from '../../domain/models/Catalog';
import { useCartStore } from '../../application/stores/cart';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useThumbUrl } from '../../composables/useMediaUrl';

const { pick } = useLocalized();
const thumb = useThumbUrl();
const { locale } = useI18n();
const colorText = (c: string) => colorNameOf(variants.value, c, locale.value === 'en');

// startId: the variant to open on, e.g. the colour picked on the product page.
const props = defineProps<{ group: ProductGroup | null; startId?: number | null }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const cart = useCartStore();
const route = useRoute();
// Already on a product page: no link to it.
const onProductPage = computed(() => route.path.startsWith('/product/'));
const f = useFormat();
const qty = ref(1);
const qtyInput = ref<HTMLInputElement | null>(null);
const selectedId = ref<number | null>(null);

const variants = computed(() => props.group?.variants ?? []);
const product = computed<Product | undefined>(() => variants.value.find((v) => v.productId === selectedId.value) ?? variants.value[0]);
const colors = computed(() => [...new Set(variants.value.map((v) => v.color ?? ''))]);
const sizes = computed(() => [...new Set(variants.value.map((v) => v.size ?? ''))]);
const color = computed(() => product.value?.color ?? '');
const sizeChoices = computed(() => variants.value.filter((v) => (v.color ?? '') === color.value));
const colorInStock = (c: string) => variants.value.some((v) => (v.color ?? '') === c && v.inStock);

const option = (active: boolean, available: boolean) => [
  'min-w-12 px-3 h-9 rounded border text-sm font-semibold transition-colors',
  active ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2',
  available ? '' : 'opacity-40 line-through',
];

// Same size in the new colour if there is one, otherwise its first size in stock.
const pickColor = (c: string) => {
  const inColor = variants.value.filter((v) => (v.color ?? '') === c);
  const next = inColor.find((v) => v.size === product.value?.size && v.inStock) ?? inColor.find((v) => v.inStock) ?? inColor[0];
  if (next) selectedId.value = next.productId;
};

const current = computed(() => (product.value ? cart.qtyOf(product.value.productId) : 0));
const validQty = computed(() => (Number.isFinite(qty.value) ? Math.max(0, Math.floor(qty.value)) : 0));
const unit = computed(() => (product.value ? unitPriceFor(product.value.standardPrice, product.value.tiers, Math.max(1, validQty.value), product.value.promoPrice, product.value.memberDiscount) : 0));
const sortedTiers = computed(() => [...(product.value?.tiers ?? [])].sort((a, b) => a.minQty - b.minQty));

// Opening: start on the asked-for variant, else one already in the cart, else the first one in stock.
watch(() => props.group, async (group) => {
  if (!group) return;
  const start = group.variants.find((v) => v.productId === props.startId)
    ?? group.variants.find((v) => cart.qtyOf(v.productId) > 0) ?? group.variants.find((v) => v.inStock) ?? group.variants[0];
  selectedId.value = start?.productId ?? null;
  qty.value = current.value || 1;
  await nextTick();
  qtyInput.value?.select();
});

// Switching variant shows that variant's quantity in the cart.
watch(selectedId, () => { qty.value = current.value || 1; });

const close = () => emit('close');
const confirm = () => {
  if (!product.value || validQty.value < 1) return;
  cart.setQty(product.value, validQty.value);
  close();
};
const remove = () => {
  if (product.value) cart.remove(product.value.productId);
  close();
};
</script>
