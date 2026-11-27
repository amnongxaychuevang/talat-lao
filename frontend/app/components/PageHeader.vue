<template>
  <div class="flex flex-col gap-2.5 sm:gap-4 sm:flex-row sm:items-end" :class="title ? 'sm:justify-between' : 'sm:justify-end'">
    <div v-if="title || subtitle || eyebrow" class="min-w-0">
      <p v-if="eyebrow" class="text-[11px] font-bold uppercase tracking-wide text-primary-ink">{{ eyebrow }}</p>
      <h2 v-if="title" class="text-lg sm:text-2xl font-bold tracking-tight text-ink">{{ title }}</h2>
      <p v-if="subtitle" class="mt-0.5 sm:mt-1 text-xs sm:text-sm text-ink-muted">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap items-center gap-2">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title?: string; subtitle?: string; eyebrow?: string }>();
</script>
