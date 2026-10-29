<template>
  <div class="stat-card">
    <div class="flex items-center justify-between gap-3">
      <p class="text-xs font-semibold text-ink-muted">{{ label }}</p>
      <span v-if="icon" :class="['w-8 h-8 rounded flex items-center justify-center', toneClass]">
        <AppIcon :name="icon" class="h-4 w-4" />
      </span>
    </div>
    <p class="text-2xl font-bold tnum text-ink leading-tight">{{ value }}</p>
    <p v-if="hint" class="text-xs text-ink-subtle">{{ hint }}</p>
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
