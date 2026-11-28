<template>
  <div class="stat-card min-w-0">
    <div class="flex items-center justify-between gap-2">
      <p class="text-xs font-semibold text-ink-muted min-w-0 truncate">{{ label }}</p>
      <span v-if="icon" :class="['w-6 h-6 shrink-0 rounded flex items-center justify-center', toneClass]">
        <AppIcon :name="icon" class="h-3.5 w-3.5" />
      </span>
    </div>
    <p class="text-base sm:text-lg font-bold tnum text-ink leading-tight break-words min-w-0">{{ value }}</p>
    <p v-if="hint" class="text-[11px] text-ink-subtle truncate">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  label: string;
  value: string | number;
  hint?: string;
  icon?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
}>(), { hint: undefined, icon: undefined, tone: 'primary' });

const TONES = {
  primary: 'bg-primary-soft text-primary-ink',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};
const toneClass = computed(() => TONES[props.tone]);
</script>
