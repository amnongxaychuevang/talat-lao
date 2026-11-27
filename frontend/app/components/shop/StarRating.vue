<template>
  <!-- Picking: five buttons (arrow keys move, like radio buttons). Showing: stars filled to the average. -->
  <span
    v-if="editable"
    class="inline-flex items-center gap-1"
    role="radiogroup"
    :aria-label="$t('reviews.your_rating')"
  >
    <button
      v-for="n in 5"
      :key="n"
      type="button"
      role="radio"
      :aria-checked="modelValue === n"
      :aria-label="$t('reviews.stars', { count: n })"
      class="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      @click="emit('update:modelValue', n)"
      @mouseenter="hover = n"
      @mouseleave="hover = 0"
    >
      <svg :class="[sizeClass, (hover || modelValue) >= n ? 'text-amber-400' : 'text-line-strong']" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path :d="STAR" /></svg>
    </button>
  </span>
  <span v-else class="relative inline-flex shrink-0" role="img" :aria-label="$t('reviews.rated', { value: value.toFixed(1) })">
    <span class="inline-flex text-line-strong">
      <svg v-for="n in 5" :key="n" :class="sizeClass" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path :d="STAR" /></svg>
    </span>
    <span class="absolute inset-0 inline-flex overflow-hidden text-amber-400" :style="{ width: `${Math.max(0, Math.min(5, value)) * 20}%` }">
      <svg v-for="n in 5" :key="n" :class="[sizeClass, 'shrink-0']" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path :d="STAR" /></svg>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

const props = withDefaults(defineProps<{ value?: number; modelValue?: number; editable?: boolean; size?: 'sm' | 'md' | 'lg' }>(), {
  value: 0, modelValue: 0, editable: false, size: 'sm',
});
const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>();

const STAR = 'M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.37 4.2a1 1 0 0 0 .95.69h4.42c.97 0 1.37 1.24.59 1.81l-3.58 2.6a1 1 0 0 0-.36 1.12l1.37 4.2c.3.93-.76 1.7-1.54 1.12l-3.58-2.6a1 1 0 0 0-1.18 0l-3.58 2.6c-.78.58-1.84-.2-1.54-1.12l1.37-4.2a1 1 0 0 0-.36-1.12L2.12 9.63c-.78-.57-.38-1.81.59-1.81h4.42a1 1 0 0 0 .95-.69l1.37-4.2Z';
const hover = ref(0);
const sizeClass = computed(() => ({ sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-7 w-7' }[props.size]));
</script>
