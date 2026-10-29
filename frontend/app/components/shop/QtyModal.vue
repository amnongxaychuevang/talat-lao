<template>
  <AppModal :open="!!product" :title="product?.name ?? ''" :subtitle="product?.sku" size="sm" @update:open="close">
    <form v-if="product" id="qty-form" class="flex flex-col gap-4" @submit.prevent="confirm">
      <div v-if="product.tiers.length" class="rounded border border-success-line bg-success-soft px-3 py-2 text-sm">
        <p class="font-semibold text-success mb-1">{{ $t('shop.your_prices') }}</p>
        <ul class="space-y-0.5 tnum">
          <li v-for="tier in sortedTiers" :key="tier.minQty" class="flex justify-between gap-4">
            <span>{{ $t('shop.from_qty', { qty: tier.minQty }) }}</span>
            <span class="font-semibold">{{ f.baht(tier.price) }}</span>
          </li>
        </ul>
      </div>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('shop.quantity') }}</span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary w-10 px-0" :aria-label="$t('shop.less')" @click="qty = Math.max(1, qty - 1)">
            <AppIcon name="minus" class="h-4 w-4" />
          </button>
          <input ref="qtyInput" v-model.number="qty" type="number" min="1" inputmode="numeric" class="input-field text-center text-lg font-bold tnum" required >
          <button type="button" class="btn-secondary w-10 px-0" :aria-label="$t('shop.more')" @click="qty += 1">
            <AppIcon name="plus" class="h-4 w-4" />
          </button>
        </div>
      </label>

      <div class="flex items-center justify-between text-sm">
        <span class="text-ink-muted">{{ $t('shop.unit_price') }} {{ f.baht(unit) }}</span>
        <span class="text-lg font-bold text-primary-ink tnum">{{ f.baht(unit * validQty) }}</span>
      </div>
    </form>

    <template #footer>
      <button v-if="current" type="button" class="btn-ghost text-danger mr-auto" @click="remove">{{ $t('shop.remove') }}</button>
      <button type="button" class="btn-secondary" @click="close">{{ $t('common.cancel') }}</button>
      <button type="submit" form="qty-form" class="btn-primary" :disabled="validQty < 1">
        {{ current ? $t('shop.update_cart') : $t('shop.add_to_cart') }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { Product } from '../../domain/models/Catalog';
import { unitPriceFor } from '../../domain/models/Catalog';
import { useCartStore } from '../../application/stores/cart';
import { useFormat } from '../../composables/useFormat';

const props = defineProps<{ product: Product | null }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const cart = useCartStore();
const f = useFormat();
const qty = ref(1);
const qtyInput = ref<HTMLInputElement | null>(null);

const current = computed(() => (props.product ? cart.qtyOf(props.product.productId) : 0));
const validQty = computed(() => (Number.isFinite(qty.value) ? Math.max(0, Math.floor(qty.value)) : 0));
const unit = computed(() => (props.product ? unitPriceFor(props.product.standardPrice, props.product.tiers, Math.max(1, validQty.value)) : 0));
const sortedTiers = computed(() => [...(props.product?.tiers ?? [])].sort((a, b) => a.minQty - b.minQty));

watch(() => props.product, async (product) => {
  if (!product) return;
  qty.value = current.value || 1;
  await nextTick();
  qtyInput.value?.select();
});

const close = () => emit('close');
const confirm = () => {
  if (!props.product || validQty.value < 1) return;
  cart.setQty(props.product, validQty.value);
  close();
};
const remove = () => {
  if (props.product) cart.remove(props.product.productId);
  close();
};
</script>
