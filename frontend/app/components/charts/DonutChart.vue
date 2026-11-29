<template>
  <div class="grid gap-4 md:grid-cols-[9.5rem_1fr] items-center">
    <!-- Compact Interactive SVG Donut Ring -->
    <div class="relative mx-auto w-36 h-36 flex items-center justify-center">
      <svg viewBox="0 0 200 200" class="w-full h-full -rotate-90 overflow-visible" role="img" :aria-label="title">
        <circle
          cx="100"
          cy="100"
          :r="RADIUS"
          fill="none"
          class="stroke-surface-2"
          :stroke-width="STROKE"
        />
        <circle
          v-for="(s, idx) in slices"
          :key="s.key"
          cx="100"
          cy="100"
          :r="RADIUS"
          fill="none"
          :stroke="s.color"
          :stroke-width="hovered === idx ? STROKE + 4 : STROKE"
          :stroke-dasharray="`${s.arc} ${CIRC - s.arc}`"
          :stroke-dashoffset="-s.offset"
          stroke-linecap="butt"
          :class="[
            'transition-all duration-200 cursor-pointer',
            hovered !== null && hovered !== idx ? 'opacity-40' : 'opacity-100',
          ]"
          @pointerenter="hovered = idx"
          @pointerleave="hovered = null"
        />
      </svg>

      <!-- Center Readout -->
      <div class="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
        <template v-if="activeSlice">
          <span class="text-[10px] font-semibold text-ink-muted truncate max-w-[5.5rem]">{{ activeSlice.label }}</span>
          <span class="text-xs font-extrabold text-ink tnum">{{ format(activeSlice.value) }}</span>
          <span class="mt-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold tnum text-white" :style="{ backgroundColor: activeSlice.color }">
            {{ activeSlice.percent }}%
          </span>
        </template>
        <template v-else>
          <span class="text-[10px] font-medium text-ink-subtle">{{ totalLabel ?? $t('chart.total') }}</span>
          <span class="text-xs font-extrabold text-ink tnum mt-0.5">{{ format(total) }}</span>
          <span class="text-[10px] text-ink-muted tnum">{{ $t('chart.slices', { n: slices.length }) }}</span>
        </template>
      </div>
    </div>

    <!-- Compact 2-Column Color-coded Category Legend & Bars -->
    <ul class="grid sm:grid-cols-2 gap-x-3 gap-y-1.5 min-w-0">
      <li
        v-for="(s, idx) in slices"
        :key="s.key"
        :class="[
          'flex flex-col gap-1 px-2 py-1 rounded border transition-colors cursor-pointer min-w-0',
          hovered === idx ? 'bg-surface-2 border-line-strong' : 'border-transparent hover:bg-surface-2/60',
        ]"
        @pointerenter="hovered = idx"
        @pointerleave="hovered = null"
      >
        <div class="flex items-center justify-between gap-1.5 text-xs">
          <span class="inline-flex items-center gap-1.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-xs shrink-0" :style="{ backgroundColor: s.color }" />
            <span class="font-semibold text-ink truncate" :title="s.label">{{ s.label }}</span>
          </span>
          <span class="inline-flex items-center gap-1.5 shrink-0 tnum">
            <span class="font-bold text-ink">{{ format(s.value) }}</span>
            <span class="text-[11px] font-semibold text-ink-muted">{{ s.percent }}%</span>
          </span>
        </div>
        <div class="h-1.5 rounded-full bg-surface-2 overflow-hidden">
          <div
            class="h-full rounded-full transition-all duration-300"
            :style="{ width: `${Math.max(2, s.percent)}%`, backgroundColor: s.color }"
          />
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

export interface DonutRow {
  key: string;
  label: string;
  value: number;
  hint?: string;
}

const props = withDefaults(defineProps<{
  rows: DonutRow[];
  title: string;
  format: (value: number) => string;
  totalLabel?: string;
}>(), {
  totalLabel: undefined,
});

const PALETTE = [
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#6366F1',
];

const RADIUS = 74;
const STROKE = 24;
const CIRC = 2 * Math.PI * RADIUS;

const hovered = ref<number | null>(null);

const sorted = computed(() => [...props.rows].filter((r) => r.value > 0).sort((a, b) => b.value - a.value));
const total = computed(() => sorted.value.reduce((sum, r) => sum + r.value, 0));

const slices = computed(() => {
  let accOffset = 0;
  const tot = total.value || 1;
  return sorted.value.map((r, i) => {
    const ratio = r.value / tot;
    const arc = Math.max(0, ratio * CIRC - (sorted.value.length > 1 ? 2 : 0));
    const fullArc = ratio * CIRC;
    const item = {
      ...r,
      color: PALETTE[i % PALETTE.length]!,
      percent: Math.round(ratio * 100),
      arc,
      offset: accOffset,
    };
    accOffset += fullArc;
    return item;
  });
});

const activeSlice = computed(() => (hovered.value !== null ? slices.value[hovered.value] ?? null : null));
</script>
