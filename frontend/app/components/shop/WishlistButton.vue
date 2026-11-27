<template>
  <!-- ♡ save for later (filled when saved). Guests are sent to sign in. -->
  <button
    type="button"
    :class="[
      'inline-flex items-center justify-center rounded-full transition-colors',
      floating ? 'h-9 w-9 bg-surface/90 shadow-sm backdrop-blur hover:bg-surface' : 'h-10 w-10 border border-line-strong bg-surface hover:bg-surface-2',
      on ? 'text-danger' : 'text-ink-muted hover:text-danger',
    ]"
    :aria-pressed="on"
    :aria-label="on ? $t('wishlist.remove') : $t('wishlist.add')"
    :title="on ? $t('wishlist.remove') : $t('wishlist.add')"
    :disabled="busy"
    @click.stop.prevent="toggle(group)"
  >
    <svg class="h-5 w-5" viewBox="0 0 24 24" :fill="on ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useWishlist } from '../../composables/useWishlist';
import type { Product } from '../../domain/models/Catalog';

const props = withDefaults(defineProps<{ group: { variants: Pick<Product, 'productId'>[] }; floating?: boolean }>(), { floating: false });
const { has, toggle, ensureLoaded, busy } = useWishlist();
const on = computed(() => has(props.group));
onMounted(ensureLoaded);
</script>
