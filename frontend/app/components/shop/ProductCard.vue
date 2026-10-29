<template>
  <button
    type="button"
    :disabled="!group.inStock"
    :class="[
      'panel text-left flex flex-col overflow-hidden transition-colors',
      group.inStock ? 'hover:border-primary cursor-pointer' : 'opacity-50 grayscale cursor-not-allowed',
    ]"
    :aria-label="group.inStock ? $t('shop.add_named', { name: group.name }) : $t('shop.sold_out_named', { name: group.name })"
    @click="$emit('pick', group)"
  >
    <div class="relative aspect-square bg-surface-2 flex items-center justify-center">
      <img v-if="image" :src="image" :alt="group.name" class="w-full h-full object-cover" loading="lazy">
      <AppIcon v-else name="image" class="h-10 w-10 text-ink-subtle" />
      <span v-if="!group.inStock" class="absolute top-2 left-2 badge-neutral">{{ $t('shop.sold_out') }}</span>
      <span v-else-if="inCart" class="absolute top-2 right-2 badge-info tnum">{{ $t('shop.in_cart', { count: inCart }) }}</span>
    </div>
    <div class="p-3 flex flex-col gap-1 flex-1">
      <p class="text-sm font-semibold leading-snug line-clamp-2">{{ group.name }}</p>
      <p v-if="optionsLabel" class="text-xs text-ink-subtle line-clamp-1">{{ optionsLabel }}</p>
      <div class="mt-auto flex items-end justify-between gap-2">
        <p class="text-base font-bold text-primary-ink tnum">
          {{ group.minPrice === group.maxPrice ? f.money(group.minPrice) : `${f.money(group.minPrice)} – ${f.money(group.maxPrice)}` }}
        </p>
        <p v-if="group.hasStepPrice" class="text-[11px] text-success font-semibold">{{ $t('shop.has_step_price') }}</p>
      </div>
    </div>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ProductGroup } from '../../domain/models/Catalog';
import { useCartStore } from '../../application/stores/cart';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';

const props = defineProps<{ group: ProductGroup }>();
defineEmits<{ (e: 'pick', group: ProductGroup): void }>();

const { t } = useI18n();
const cart = useCartStore();
const f = useFormat();
const media = useMediaUrl();
const image = computed(() => media(props.group.imageUrl));
const inCart = computed(() => props.group.variants.reduce((n, v) => n + cart.qtyOf(v.productId), 0));

// "ขาว · ดำ · M · L" for families; colour/size of the single product otherwise.
const optionsLabel = computed(() => {
  const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))];
  const colors = unique(props.group.variants.map((v) => v.color));
  const sizes = unique(props.group.variants.map((v) => v.size));
  if (props.group.variants.length === 1) return [...colors, ...sizes].join(' · ');
  return [colors.length > 1 ? t('shop.colors_count', { count: colors.length }) : colors[0], sizes.join(' · ')].filter(Boolean).join(' · ');
});
</script>
