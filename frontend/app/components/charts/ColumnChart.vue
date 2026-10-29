<template>
  <figure ref="root" class="relative m-0" :aria-label="title">
    <svg :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="title" class="block overflow-visible">
      <!-- Recessive frame: hairline solid gridlines, axis text in muted ink -->
      <g>
        <template v-for="tick in ticks" :key="tick">
          <line :x1="PAD_L" :x2="width - PAD_R" :y1="y(tick)" :y2="y(tick)" class="stroke-line" stroke-width="1" />
          <text :x="PAD_L - 8" :y="y(tick)" dy="0.32em" text-anchor="end" class="fill-ink-subtle text-[11px] tnum">{{ compact(tick) }}</text>
        </template>
      </g>

      <!-- Columns: grow from the baseline, 4px rounded top, square at the base -->
      <g>
        <path
          v-for="(p, i) in points"
          :key="p.key"
          :d="column(i, p.value)"
          :class="['fill-primary transition-opacity', active !== null && active !== i ? 'opacity-40' : '']"
        />
      </g>

      <!-- One direct label: the highest column -->
      <text
        v-if="peak !== null && points[peak]!.value > 0"
        :x="cx(peak)"
        :y="y(points[peak]!.value) - 6"
        text-anchor="middle"
        class="fill-ink text-[11px] font-semibold tnum"
      >{{ format(points[peak]!.value) }}</text>

      <!-- X labels: only as many as fit without colliding -->
      <text
        v-for="i in xLabelIndexes"
        :key="`x${i}`"
        :x="cx(i)"
        :y="height - PAD_B + 16"
        text-anchor="middle"
        class="fill-ink-subtle text-[11px] tnum"
      >{{ points[i]!.label }}</text>

      <!-- Hit targets: the whole band, larger than the column; same details on focus as on hover -->
      <rect
        v-for="(p, i) in points"
        :key="`hit${p.key}`"
        :x="PAD_L + i * band"
        :y="PAD_T"
        :width="band"
        :height="plotH"
        fill="transparent"
        tabindex="0"
        class="outline-none cursor-default"
        :aria-label="`${p.label}: ${format(p.value)}`"
        @pointerenter="active = i"
        @pointerleave="active = null"
        @focus="active = i"
        @blur="active = null"
      />
    </svg>

    <!-- Tooltip: value leads, label follows -->
    <div
      v-if="active !== null"
      class="panel-float pointer-events-none absolute z-10 px-3 py-2 text-xs whitespace-nowrap"
      :style="tooltipStyle"
      role="status"
    >
      <p class="text-sm font-bold text-ink tnum">{{ format(points[active]!.value) }}</p>
      <p class="text-ink-muted">{{ points[active]!.label }}</p>
      <p v-for="extra in points[active]!.details ?? []" :key="extra.label" class="flex justify-between gap-4 text-ink-muted">
        <span>{{ extra.label }}</span><span class="font-semibold text-ink tnum">{{ extra.value }}</span>
      </p>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

export interface ColumnPoint {
  key: string;
  /** X-axis label, e.g. "29 ต.ค." */
  label: string;
  value: number;
  /** Extra rows for the tooltip, already formatted. */
  details?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<{
  points: ColumnPoint[];
  title: string;
  format: (value: number) => string;
  height?: number;
}>(), { height: 220 });

const PAD_L = 48;
const PAD_R = 8;
const PAD_T = 20;
const PAD_B = 26;
const BAR_MAX = 24;
const GAP = 2;

const root = ref<HTMLElement | null>(null);
const width = ref(600);
const active = ref<number | null>(null);
let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = Math.max(240, Math.floor(entry!.contentRect.width)); });
  if (root.value) observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());

const plotW = computed(() => width.value - PAD_L - PAD_R);
const plotH = computed(() => props.height - PAD_T - PAD_B);
const band = computed(() => plotW.value / Math.max(1, props.points.length));
const barW = computed(() => Math.max(2, Math.min(BAR_MAX, band.value - GAP)));

// Clean ticks: 0 and steps of 1, 2 or 5 × 10^n up to the max.
const ticks = computed(() => {
  const max = Math.max(0, ...props.points.map((p) => p.value));
  if (max <= 0) return [0];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 0.0001; v += step) out.push(v);
  if (out[out.length - 1]! < max) out.push(out[out.length - 1]! + step);
  return out;
});
const top = computed(() => ticks.value[ticks.value.length - 1] || 1);
const y = (v: number) => PAD_T + plotH.value - (Math.max(0, v) / top.value) * plotH.value;
const cx = (i: number) => PAD_L + i * band.value + band.value / 2;

/** A column path: square base, 4px rounded top (less if the column is shorter). */
const column = (i: number, value: number) => {
  const h = Math.max(0, (Math.max(0, value) / top.value) * plotH.value);
  if (h <= 0) return '';
  const w = barW.value;
  const x = cx(i) - w / 2;
  const base = PAD_T + plotH.value;
  const r = Math.min(4, w / 2, h);
  return `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + w - r} Q${x + w},${base - h} ${x + w},${base - h + r} V${base} Z`;
};

const peak = computed(() => {
  if (!props.points.length) return null;
  let best = 0;
  props.points.forEach((p, i) => { if (p.value > props.points[best]!.value) best = i; });
  return best;
});

// About one label per 56px so they never collide; always the last one.
const xLabelIndexes = computed(() => {
  const n = props.points.length;
  const every = Math.max(1, Math.ceil(56 / band.value));
  const idx: number[] = [];
  for (let i = 0; i < n; i += every) idx.push(i);
  if (n && idx[idx.length - 1] !== n - 1) {
    if (n - 1 - idx[idx.length - 1]! < every) idx.pop();
    idx.push(n - 1);
  }
  return idx;
});

const compact = (v: number) => (v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(v));

const tooltipStyle = computed(() => {
  if (active.value === null) return {};
  const x = cx(active.value);
  const flip = x > width.value * 0.65;
  // Sits above the column top, beside the column, so it never covers the axis labels.
  return {
    top: `${y(props.points[active.value]!.value)}px`,
    transform: 'translateY(-100%)',
    left: flip ? 'auto' : `${x + 12}px`,
    right: flip ? `${width.value - x + 12}px` : 'auto',
  };
});
</script>
