<template>
  <!-- The one "nothing here" block: list pages, cards and small sections all look the same -->
  <div class="flex flex-col items-center justify-center text-center" :class="compact ? 'py-6 gap-2' : 'py-16 gap-3'">
    <span class="rounded-full bg-surface-2 text-ink-subtle flex items-center justify-center" :class="compact ? 'h-9 w-9' : 'h-12 w-12'">
      <AppIcon :name="icon" :class="compact ? 'h-4 w-4' : 'h-6 w-6'" />
    </span>
    <p class="text-sm text-ink-muted">{{ message || $t('common.no_data') }}</p>
    <div v-if="$slots.default" class="mt-1 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Defaults to "no data". */
    message?: string;
    icon?: string;
    /** Smaller, for a section inside a page or a popup. */
    compact?: boolean;
  }>(),
  { message: '', icon: 'box', compact: false }
);
</script>
