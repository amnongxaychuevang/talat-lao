<template>
  <ul class="flex flex-col gap-2.5" :aria-label="title">
    <!-- Name and value on one line, the bar under them across the full width: reads well even in a narrow column -->
    <li v-for="row in rows" :key="row.key" class="flex flex-col gap-1 text-sm">
      <span class="flex items-end justify-between gap-3">
        <span class="min-w-0">
          <span class="block truncate text-ink" :title="row.label">{{ row.label }}</span>
          <span v-if="row.hint" class="block truncate text-[11px] text-ink-subtle tnum">{{ row.hint }}</span>
        </span>
        <span class="text-xs font-semibold text-ink tnum whitespace-nowrap">{{ format(row.value) }}</span>
      </span>
      <!-- Bar grows from one baseline across its own track; rounded end -->
      <span class="h-1.5 rounded-full bg-surface-2">
        <span
          class="block h-1.5 rounded-full bg-primary"
          :style="{ width: `${max > 0 ? Math.max(0.5, (Math.max(0, row.value) / max) * 100) : 0}%` }"
          :title="`${row.label}: ${format(row.value)}`"
        />
      </span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';

// Ranked magnitudes (best sellers, expenses by category): one hue, value beside each name.
const props = defineProps<{
  rows: { key: string; label: string; value: number; hint?: string }[];
  title: string;
  format: (value: number) => string;
}>();

// Bars are always ranked by the value they show.
const rows = computed(() => [...props.rows].sort((x, y) => y.value - x.value));
const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value)));
</script>
