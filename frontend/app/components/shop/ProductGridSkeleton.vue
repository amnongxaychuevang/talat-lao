<template>
  <!-- Placeholder cards shaped like ProductCard (square photo, name, options, price), so nothing jumps when the real cards arrive -->
  <template v-if="inline">
    <div v-for="n in count" :key="`skel-${n}`" class="panel overflow-hidden flex flex-col" aria-hidden="true">
      <div class="skeleton !rounded-none aspect-square w-full" />
      <div class="p-2 sm:p-3 flex flex-col gap-1.5 sm:gap-2">
        <div class="skeleton h-3.5 w-11/12" />
        <div class="skeleton h-3 w-1/2" />
        <div class="skeleton h-4 w-2/5 mt-1" />
      </div>
    </div>
  </template>
  <div v-else :class="gridClass" role="status" aria-live="polite">
    <div v-for="n in count" :key="`skel-${n}`" class="panel overflow-hidden flex flex-col" aria-hidden="true">
      <div class="skeleton !rounded-none aspect-square w-full" />
      <div class="p-2 sm:p-3 flex flex-col gap-1.5 sm:gap-2">
        <div class="skeleton h-3.5 w-11/12" />
        <div class="skeleton h-3 w-1/2" />
        <div class="skeleton h-4 w-2/5 mt-1" />
      </div>
    </div>
    <span class="sr-only">{{ $t('common.loading') }}</span>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number;
    /** Render skeleton cards directly inside an existing parent CSS grid (e.g. infinite scroll append). */
    inline?: boolean;
    /** The grid of the list it stands in for (default: the shop front product grid). */
    gridClass?: string;
  }>(),
  { count: 12, inline: false, gridClass: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3' },
);
</script>
