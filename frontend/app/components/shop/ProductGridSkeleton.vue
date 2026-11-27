<template>
  <template v-if="inline">
    <div
      v-for="n in count"
      :key="`skel-${n}`"
      class="rounded-xl skeleton aspect-[3/4] w-full"
      aria-hidden="true"
    />
  </template>
  <div
    v-else
    class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3"
    role="status"
    aria-live="polite"
  >
    <div
      v-for="n in count"
      :key="`skel-${n}`"
      class="rounded-xl skeleton aspect-[3/4] w-full"
      aria-hidden="true"
    />
    <span class="sr-only">{{ $t('common.loading') }}</span>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number;
    /** Render skeleton cards directly inside an existing parent CSS grid (e.g. infinite scroll append). */
    inline?: boolean;
  }>(),
  {
    count: 6,
    inline: false,
  },
);
</script>
