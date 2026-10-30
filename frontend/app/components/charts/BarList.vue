<template>
  <ul class="flex flex-col gap-2.5" :aria-label="title">
    <li v-for="row in rows" :key="row.key" class="grid grid-cols-[minmax(6rem,12rem)_1fr_5.5rem] items-center gap-3 text-sm">
      <span class="min-w-0">
        <span class="block truncate text-ink-muted" :title="row.label">{{ row.label }}</span>
        <span v-if="row.hint" class="block truncate text-[11px] text-ink-subtle tnum">{{ row.hint }}</span>
      </span>
      <!-- Bar grows from one baseline across its own track; 4px rounded end, square at the start -->
      <span class="min-w-0 h-3 rounded-r bg-surface-2">
        <span
          class="block h-3 rounded-r bg-primary"
          :style="{ width: `${max > 0 ? Math.max(0.5, (Math.max(0, row.value) / max) * 100) : 0}%` }"
          :title="`${row.label}: ${format(row.value)}`"
        />
      </span>
      <span class="text-xs font-semibold text-ink tnum text-right whitespace-nowrap">{{ format(row.value) }}</span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';

// Ranked magnitudes (best sellers, expenses by category): one hue, value at each bar's tip.
const props = defineProps<{
  rows: { key: string; label: string; value: number; hint?: string }[];
  title: string;
  format: (value: number) => string;
}>();

// Bars are always ranked by the value they show.
const rows = computed(() => [...props.rows].sort((x, y) => y.value - x.value));
const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value)));
</script>
