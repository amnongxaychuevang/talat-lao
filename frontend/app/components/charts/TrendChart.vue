<template>
  <figure ref="root" class="relative m-0" :aria-label="title">
    <!-- Legend: always there for two series, so colour is never the only key -->
    <figcaption class="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2 text-xs text-ink-muted">
      <span v-for="s in series" :key="s.key" class="inline-flex items-center gap-1.5">
        <span :class="['inline-block w-3 h-0.5 rounded-full', s.swatch]" />{{ s.label }}
      </span>
    </figcaption>

    <svg
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      role="img"
      :aria-label="title"
      class="block overflow-visible touch-pan-y"
      @pointermove="onMove"
      @pointerleave="active = null"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" class="[stop-color:rgb(var(--primary))]" stop-opacity="0.28" />
          <stop offset="100%" class="[stop-color:rgb(var(--primary))]" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="`${gradientId}-2`" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" class="[stop-color:rgb(var(--series-2))]" stop-opacity="0.18" />
          <stop offset="100%" class="[stop-color:rgb(var(--series-2))]" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- Recessive frame: dashed gridlines, axis text in muted ink -->
      <g>
        <template v-for="tick in ticks" :key="tick">
          <line :x1="PAD_L" :x2="width - PAD_R" :y1="y(tick)" :y2="y(tick)" :class="tick === 0 ? 'stroke-line-strong' : 'stroke-line'" :stroke-dasharray="tick === 0 ? undefined : '3 3'" stroke-width="1" />
          <text :x="PAD_L - 8" :y="y(tick)" dy="0.32em" text-anchor="end" class="fill-ink-subtle text-[11px] tnum">{{ compact(tick) }}</text>
        </template>
      </g>

      <!-- Smooth areas & curves for both series -->
      <path :d="area(0)" :fill="`url(#${gradientId})`" />
      <path v-if="series.length > 1" :d="area(1)" :fill="`url(#${gradientId}-2)`" />
      <path v-for="(s, si) in series" :key="s.key" :d="line(si)" fill="none" :class="s.stroke" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />

      <!-- One direct label: the best day -->
      <text
        v-if="peak !== null && active === null"
        :x="labelX(peak)"
        :y="y(points[peak]!.values[0]!) - 10"
        :text-anchor="labelAnchor(peak)"
        class="fill-ink text-[11px] font-semibold tnum"
      >{{ format(points[peak]!.values[0]!) }}</text>

      <!-- X labels: only as many as fit -->
      <text
        v-for="i in xLabelIndexes"
        :key="`x${i}`"
        :x="x(i)"
        :y="height - PAD_B + 18"
        :text-anchor="i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'"
        class="fill-ink-subtle text-[11px] tnum"
      >{{ points[i]!.label }}</text>

      <!-- Crosshair + markers (8px, ringed with the surface) for the hovered day -->
      <g v-if="active !== null">
        <line :x1="x(active)" :x2="x(active)" :y1="PAD_T" :y2="PAD_T + plotH" class="stroke-ink-subtle" stroke-width="1" stroke-dasharray="3 3" />
        <circle
          v-for="(s, si) in series"
          :key="`m${s.key}`"
          :cx="x(active)"
          :cy="y(points[active]!.values[si]!)"
          r="4.5"
          :class="[s.fill, 'stroke-surface']"
          stroke-width="2"
        />
      </g>

      <!-- Keyboard: each day is focusable and shows the same tooltip -->
      <rect
        v-for="(p, i) in points"
        :key="`hit${p.key}`"
        :x="x(i) - step / 2"
        :y="PAD_T"
        :width="Math.max(1, step)"
        :height="plotH"
        fill="transparent"
        tabindex="0"
        class="outline-none"
        :aria-label="`${p.label}: ${series.map((s, si) => `${s.label} ${format(p.values[si]!)}`).join(', ')}`"
        @focus="active = i"
        @blur="active = null"
      />
    </svg>

    <!-- Tooltip: date, then each series with its key, then extras -->
    <div
      v-if="active !== null"
      class="panel-float pointer-events-none absolute z-10 px-3 py-2 text-xs whitespace-nowrap min-w-[10rem]"
      :style="tooltipStyle"
      role="status"
    >
      <p class="font-semibold text-ink mb-1">{{ points[active]!.label }}</p>
      <p v-for="(s, si) in series" :key="`t${s.key}`" class="flex items-center justify-between gap-4 text-ink-muted">
        <span class="inline-flex items-center gap-1.5"><span :class="['inline-block w-2 h-2 rounded-full', s.swatch]" />{{ s.label }}</span>
        <span class="font-bold text-ink tnum">{{ format(points[active]!.values[si]!) }}</span>
      </p>
      <p v-for="extra in points[active]!.details ?? []" :key="extra.label" class="flex justify-between gap-4 text-ink-muted">
        <span>{{ extra.label }}</span><span class="font-semibold text-ink tnum">{{ extra.value }}</span>
      </p>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';

export interface TrendPoint {
  key: string;
  /** X-axis label, e.g. "29 Oct" */
  label: string;
  /** One value per series, in the same order as `seriesLabels`. */
  values: number[];
  /** Extra tooltip rows, already formatted. */
  details?: { label: string; value: string }[];
}

// Change over time for up to two measures in the same unit (one axis, never two).
const props = withDefaults(defineProps<{
  points: TrendPoint[];
  seriesLabels: [string] | [string, string];
  title: string;
  format: (value: number) => string;
  height?: number;
}>(), { height: 260 });

// Fixed order: series 1 is the brand blue, series 2 the chart orange.
const LOOKS = [
  { stroke: 'stroke-primary', fill: 'fill-primary', swatch: 'bg-primary' },
  { stroke: 'stroke-series-2', fill: 'fill-series-2', swatch: 'bg-series-2' },
];
const series = computed(() => props.seriesLabels.map((label, i) => ({ key: `s${i}`, label, ...LOOKS[i]! })));

const PAD_L = 48;
const PAD_R = 12;
const PAD_T = 22;
const PAD_B = 28;

const gradientId = `trend-${useId()}`;
const root = ref<HTMLElement | null>(null);
const width = ref(600);
const active = ref<number | null>(null);
let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = Math.max(260, Math.floor(entry!.contentRect.width)); });
  if (root.value) observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());

const plotW = computed(() => width.value - PAD_L - PAD_R);
const plotH = computed(() => props.height - PAD_T - PAD_B);
const step = computed(() => plotW.value / Math.max(1, props.points.length - 1));
const x = (i: number) => PAD_L + (props.points.length > 1 ? i * step.value : plotW.value / 2);

// Clean ticks in steps of 1, 2 or 5 × 10^n; below zero only when a value is (a day sold at a loss).
const ticks = computed(() => {
  const all = props.points.flatMap((p) => p.values);
  const max = Math.max(0, ...all);
  const min = Math.min(0, ...all);
  if (max - min <= 0) return [0];
  const raw = (max - min) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const s = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(min / s) * s; v <= max + s * 0.0001; v += s) out.push(Math.round(v * 100) / 100);
  if (out[out.length - 1]! < max) out.push(out[out.length - 1]! + s);
  return out;
});
const lo = computed(() => ticks.value[0] ?? 0);
const hi = computed(() => ticks.value[ticks.value.length - 1] || 1);
const y = (v: number) => PAD_T + plotH.value - ((v - lo.value) / (hi.value - lo.value || 1)) * plotH.value;

const line = (si: number) => {
  const pts = props.points.map((p, i) => ({ x: x(i), y: y(p.values[si] ?? 0) }));
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0]!.x},${pts[0]!.y}`;
  let d = `M${pts[0]!.x},${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const cpx1 = p0.x + (p1.x - p0.x) * 0.42;
    const cpx2 = p1.x - (p1.x - p0.x) * 0.42;
    d += ` C${cpx1},${p0.y} ${cpx2},${p1.y} ${p1.x},${p1.y}`;
  }
  return d;
};
const area = (si: number) => (props.points.length
  ? `${line(si)} L${x(props.points.length - 1)},${y(Math.max(lo.value, 0))} L${x(0)},${y(Math.max(lo.value, 0))} Z`
  : '');

const peak = computed(() => {
  if (!props.points.length) return null;
  let best = 0;
  props.points.forEach((p, i) => { if ((p.values[0] ?? 0) > (props.points[best]!.values[0] ?? 0)) best = i; });
  return (props.points[best]!.values[0] ?? 0) > 0 ? best : null;
});
// Keep the peak label inside the plot at either edge.
const labelAnchor = (i: number) => (x(i) < PAD_L + 40 ? 'start' : x(i) > width.value - PAD_R - 40 ? 'end' : 'middle');
const labelX = (i: number) => x(i);

// About one label per 64px so they never collide; always the first and last.
const xLabelIndexes = computed(() => {
  const n = props.points.length;
  if (!n) return [];
  const every = Math.max(1, Math.ceil(64 / Math.max(1, step.value)));
  const idx: number[] = [];
  for (let i = 0; i < n; i += every) idx.push(i);
  if (idx[idx.length - 1] !== n - 1) {
    if (n - 1 - idx[idx.length - 1]! < every) idx.pop();
    idx.push(n - 1);
  }
  return idx;
});

const compact = (v: number) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  return a >= 1_000_000 ? `${sign}${+(a / 1_000_000).toFixed(1)}M` : a >= 1000 ? `${sign}${+(a / 1000).toFixed(1)}K` : String(v);
};

// The nearest day to the pointer, anywhere over the plot (a big hit target).
const onMove = (e: PointerEvent) => {
  const svg = e.currentTarget as SVGSVGElement;
  const px = e.clientX - svg.getBoundingClientRect().left;
  if (!props.points.length) return;
  const i = Math.round((px - PAD_L) / Math.max(1, step.value));
  active.value = Math.min(props.points.length - 1, Math.max(0, i));
};

const tooltipStyle = computed(() => {
  if (active.value === null) return {};
  const px = x(active.value);
  const flip = px > width.value * 0.6;
  return {
    top: `${PAD_T + 28}px`,
    left: flip ? 'auto' : `${px + 14}px`,
    right: flip ? `${width.value - px + 14}px` : 'auto',
  };
});
</script>
