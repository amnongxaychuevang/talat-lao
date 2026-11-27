<template>
  <div ref="root" class="relative">
    <SearchInput
      v-model="input"
      block
      :placeholder="placeholder || $t('picker.product_placeholder')"
      @input="onInput"
      @clear="clear"
      @focus="open = true"
      @keydown.enter.prevent="pickFirst"
    />
    <ul v-if="open && (results.length || loading)" class="panel-float absolute left-0 right-0 top-full mt-1 z-50 max-h-72 overflow-y-auto">
      <li v-if="loading" class="px-3 py-2 text-sm text-ink-subtle">{{ $t('common.loading') }}</li>
      <li v-for="p in results" :key="p.productId">
        <button type="button" class="w-full px-3 py-2 flex items-center gap-3 text-left text-sm hover:bg-surface-2" @click="pick(p)">
          <span class="font-mono text-xs text-ink-subtle w-24 truncate">{{ p.sku }}</span>
          <span class="flex-1 min-w-0 truncate">{{ p.name }}</span>
          <span v-if="p.stockQty !== undefined" :class="['tnum text-xs', p.stockQty > 0 ? 'text-ink-muted' : 'text-danger font-semibold']">
            {{ $t('picker.in_stock', { count: p.stockQty }) }}
          </span>
          <span class="tnum font-semibold">{{ f.money(p.standardPrice) }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { Product } from '../../domain/models/Catalog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { cachePosProducts, searchCachedPosProducts } from '../../composables/usePosOffline';

defineProps<{ placeholder?: string }>();
const emit = defineEmits<{ (e: 'pick', product: Product): void }>();

const f = useFormat();
const root = ref<HTMLElement | null>(null);
const results = ref<Product[]>([]);
const loading = ref(false);
const open = ref(false);

const { input, onInput, clear } = useSearch(async (search) => {
  if (!search) {
    results.value = [];
    return;
  }
  loading.value = true;
  try {
    const fetched = (await catalogRepository.getProducts({ search, limit: 15 })).products;
    results.value = fetched;
    void cachePosProducts(fetched);
    open.value = true;
  } catch {
    results.value = await searchCachedPosProducts(search, 15);
    open.value = true;
  } finally {
    loading.value = false;
  }
}, 250);

const pick = (product: Product) => {
  emit('pick', product);
  clear();
  results.value = [];
  open.value = false;
};
const pickFirst = () => results.value[0] && pick(results.value[0]);

const onDocumentClick = (e: MouseEvent) => {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
</script>
