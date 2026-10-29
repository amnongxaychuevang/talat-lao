<template>
  <button
    type="button"
    :disabled="!product.inStock"
    :class="[
      'panel text-left flex flex-col overflow-hidden transition-colors',
      product.inStock ? 'hover:border-primary cursor-pointer' : 'opacity-50 grayscale cursor-not-allowed',
    ]"
    :aria-label="product.inStock ? $t('shop.add_named', { name: product.name }) : $t('shop.sold_out_named', { name: product.name })"
    @click="$emit('pick', product)"
  >
    <div class="relative aspect-square bg-surface-2 flex items-center justify-center">
      <img v-if="image" :src="image" :alt="product.name" class="w-full h-full object-cover" loading="lazy" >
      <AppIcon v-else name="image" class="h-10 w-10 text-ink-subtle" />
      <span v-if="!product.inStock" class="absolute top-2 left-2 badge-neutral">{{ $t('shop.sold_out') }}</span>
      <span v-else-if="inCart" class="absolute top-2 right-2 badge-info tnum">{{ $t('shop.in_cart', { count: inCart }) }}</span>
    </div>
    <div class="p-3 flex flex-col gap-1 flex-1">
      <p class="text-sm font-semibold leading-snug line-clamp-2">{{ product.name }}</p>
      <p v-if="variant" class="text-xs text-ink-subtle">{{ variant }}</p>
      <div class="mt-auto flex items-end justify-between gap-2">
        <p class="text-base font-bold text-primary-ink tnum">{{ f.baht(product.price) }}</p>
        <p v-if="product.tiers.length > 1" class="text-[11px] text-success font-semibold">{{ $t('shop.has_step_price') }}</p>
      </div>
    </div>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Product } from '../../domain/models/Catalog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';

const props = defineProps<{ product: Product; inCart?: number }>();
defineEmits<{ (e: 'pick', product: Product): void }>();

const f = useFormat();
const media = useMediaUrl();
const image = computed(() => media(props.product.imageUrl));
const variant = computed(() => [props.product.color, props.product.size].filter(Boolean).join(' · '));
</script>
