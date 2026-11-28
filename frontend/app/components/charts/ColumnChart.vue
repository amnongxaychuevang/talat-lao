<template>
  <figure ref="root" class="relative m-0 flex flex-col gap-2.5" :aria-label="title">
    <!-- Top Mini KPI Summary + View Mode Switcher -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span class="inline-flex items-center gap-1.5 text-ink-muted">
          <span class="w-2.5 h-2.5 rounded-xs bg-primary inline-block" />
          <span>{{ $t('chart.total') }}: <strong class="text-ink tnum">{{ format(totalValue) }}</strong></span>
        </span>
        <span v-if="avgValue > 0" class="inline-flex items-center gap-1.5 text-ink-muted">
          <span class="w-3 border-t-2 border-dashed border-amber-500 inline-block" />
          <span>{{ $t('chart.daily_avg') }}: <strong class="text-ink tnum">{{ format(Math.round(avgValue)) }}</strong></span>
        </span>
        <span v-if="peak !== null && points[peak]!.value > 0" class="inline-flex items-center gap-1 text-ink-muted">
          <span>{{ $t('chart.peak', { label: points[peak]!.label }) }}: <strong class="text-primary-ink tnum">{{ format(points[peak]!.value) }}</strong></span>
        </span>
      </div>

      <!-- Toggle Smooth Area (default) vs Bar -->
      <div v-if="!hideSwitcher" class="inline-flex rounded border border-line bg-surface-2/60 p-0.5 text-[11px] font-semibold">
        <button
          type="button"
          :class="['px-2 py-0.5 rounded-xs transition-colors', mode === 'area' ? 'bg-surface text-primary-ink shadow-2xs' : 'text-ink-muted hover:text-ink']"
          @click="mode = 'area'"
        >
          {{ $t('chart.curve') }}
        </button>
        <button
          type="button"
          :class="['px-2 py-0.5 rounded-xs transition-colors', mode === 'bar' ? 'bg-surface text-primary-ink shadow-2xs' : 'text-ink-muted hover:text-ink']"
          @click="mode = 'bar'"
        >
          {{ $t('chart.bar') }}
        </button>
      </div>
    </div>

    <svg :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="title" class="block overflow-visible">
      <defs>
        <linearGradient :id="barGradId" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#3B82F6" />
          <stop offset="100%" stop-color="#1D4ED8" />
        </linearGradient>
        <linearGradient :id="peakGradId" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#10B981" />
          <stop offset="100%" stop-color="#059669" />
        </linearGradient>
        <linearGradient :id="areaGradId" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#3B82F6" stop-opacity="0.0" />
        </linearGradient>
      </defs>

      <!-- Horizontal gridlines -->
      <g>
        <template v-for="tick in ticks" :key="tick">
          <line
            :x1="PAD_L"
            :x2="width - PAD_R"
            :y1="y(tick)"
            :y2="y(tick)"
            :class="tick === 0 ? 'stroke-line-strong' : 'stroke-line'"
            :stroke-dasharray="tick === 0 ? undefined : '3 3'"
            stroke-width="1"
          />
          <text :x="PAD_L - 8" :y="y(tick)" dy="0.32em" text-anchor="end" class="fill-ink-subtle text-[11px] tnum">{{ compact(tick) }}</text>
        </template>
      </g>

      <!-- Average dashed reference line -->
      <line
        v-if="avgValue > 0"
        :x1="PAD_L"
        :x2="width - PAD_R"
        :y1="y(avgValue)"
        :y2="y(avgValue)"
        stroke="#F59E0B"
        stroke-width="1.25"
        stroke-dasharray="4 4"
        opacity="0.75"
      />

      <!-- BAR MODE -->
      <template v-if="mode === 'bar'">
        <!-- Subtle background tracks so every day slot has visual rhythm -->
        <g>
          <rect
            v-for="(p, i) in points"
            :key="`bg-${p.key}`"
            :x="cx(i) - barW / 2"
            :y="PAD_T"
            :width="barW"
            :height="plotH"
            rx="3"
            :class="['fill-surface-2 transition-opacity', active === i ? 'opacity-90' : 'opacity-45']"
          />
        </g>

        <!-- Gradient Columns -->
        <g>
          <path
            v-for="(p, i) in points"
            :key="p.key"
            :d="column(i, p.value)"
            :fill="i === peak ? `url(#${peakGradId})` : `url(#${barGradId})`"
            :class="['transition-opacity duration-150', active !== null && active !== i ? 'opacity-45' : 'opacity-100']"
          />
        </g>
      </template>

      <!-- SMOOTH AREA MODE -->
      <template v-else>
        <path :d="smoothAreaPath" :fill="`url(#${areaGradId})`" />
        <path :d="smoothLinePath" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle
          v-for="(p, i) in points"
          :key="`pt-${p.key}`"
          :cx="cx(i)"
          :cy="y(p.value)"
          :r="active === i ? 5 : p.value > 0 ? 3 : 2"
          :fill="i === peak && p.value > 0 ? '#10B981' : '#2563EB'"
          class="stroke-surface transition-all duration-150"
          stroke-width="1.5"
        />
      </template>

      <!-- Hovered vertical guide line -->
      <line
        v-if="active !== null"
        :x1="cx(active)"
        :x2="cx(active)"
        :y1="PAD_T"
        :y2="PAD_T + plotH"
        class="stroke-primary/50"
        stroke-width="1"
        stroke-dasharray="3 3"
      />

      <!-- Direct peak label -->
      <text
        v-if="peak !== null && points[peak]!.value > 0 && active === null"
        :x="cx(peak)"
        :y="Math.max(12, y(points[peak]!.value) - 7)"
        text-anchor="middle"
        class="fill-ink text-[11px] font-bold tnum"
      >{{ format(points[peak]!.value) }}</text>

      <!-- X labels -->
      <text
        v-for="i in xLabelIndexes"
        :key="`x${i}`"
        :x="cx(i)"
        :y="height - PAD_B + 16"
        text-anchor="middle"
        :class="['text-[11px] tnum', active === i ? 'fill-primary font-bold' : 'fill-ink-subtle']"
      >{{ points[i]!.label }}</text>

      <!-- Hit targets -->
      <rect
        v-for="(p, i) in points"
        :key="`hit${p.key}`"
        :x="PAD_L + i * band"
        :y="PAD_T"
        :width="band"
        :height="plotH"
        fill="transparent"
        tabindex="0"
        class="outline-none cursor-pointer"
        :aria-label="`${p.label}: ${format(p.value)}`"
        @pointerenter="active = i"
        @pointerleave="active = null"
        @focus="active = i"
        @blur="active = null"
      />
    </svg>

    <!-- Floating Tooltip -->
    <div
      v-if="active !== null"
      class="panel-float pointer-events-none absolute z-10 px-3 py-2 text-xs whitespace-nowrap min-w-[9.5rem]"
      :style="tooltipStyle"
      role="status"
    >
      <p class="text-[11px] font-semibold text-ink-muted mb-0.5">{{ points[active]!.label }}</p>
      <p class="text-sm font-extrabold text-primary-ink tnum">{{ format(points[active]!.value) }}</p>
      <p v-for="extra in points[active]!.details ?? []" :key="extra.label" class="flex justify-between gap-4 text-ink-muted mt-0.5">
        <span>{{ extra.label }}</span><span class="font-semibold text-ink tnum">{{ extra.value }}</span>
      </p>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';

export interface ColumnPoint {
  key: string;
  label: string;
  value: number;
  details?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<{
  points: ColumnPoint[];
  title: string;
  format: (value: number) => string;
  height?: number;
  defaultMode?: 'area' | 'bar';
  hideSwitcher?: boolean;
}>(), { height: 220, defaultMode: 'area', hideSwitcher: false });

const uid = useId();
const barGradId = `col-bar-${uid}`;
const peakGradId = `col-peak-${uid}`;
const areaGradId = `col-area-${uid}`;

const mode = ref<'bar' | 'area'>(props.defaultMode);

const PAD_L = 48;
const PAD_R = 10;
const PAD_T = 22;
const PAD_B = 26;
const BAR_MAX = 22;
const GAP = 4;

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
const barW = computed(() => Math.max(4, Math.min(BAR_MAX, band.value - GAP)));

const totalValue = computed(() => props.points.reduce((sum, p) => sum + Math.max(0, p.value), 0));
const avgValue = computed(() => (props.points.length ? totalValue.value / props.points.length : 0));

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

const column = (i: number, value: number) => {
  const h = Math.max(0, (Math.max(0, value) / top.value) * plotH.value);
  if (h <= 0) return '';
  const w = barW.value;
  const x = cx(i) - w / 2;
  const base = PAD_T + plotH.value;
  const r = Math.min(4, w / 2, h);
  return `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + w - r} Q${x + w},${base - h} ${x + w},${base - h + r} V${base} Z`;
};

// Smooth monotone cubic curve through all points
const smoothLinePath = computed(() => {
  const pts = props.points.map((p, i) => ({ x: cx(i), y: y(p.value) }));
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0]!.x},${pts[0]!.y}`;
  let d = `M${pts[0]!.x},${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const cpx1 = p0.x + (p1.x - p0.x) * 0.45;
    const cpx2 = p1.x - (p1.x - p0.x) * 0.45;
    d += ` C${cpx1},${p0.y} ${cpx2},${p1.y} ${p1.x},${p1.y}`;
  }
  return d;
});

const smoothAreaPath = computed(() => {
  if (!props.points.length) return '';
  const base = PAD_T + plotH.value;
  return `${smoothLinePath.value} L${cx(props.points.length - 1)},${base} L${cx(0)},${base} Z`;
});

const peak = computed(() => {
  if (!props.points.length) return null;
  let best = 0;
  props.points.forEach((p, i) => { if (p.value > props.points[best]!.value) best = i; });
  return props.points[best]!.value > 0 ? best : null;
});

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
  return {
    top: `${Math.max(40, y(props.points[active.value]!.value))}px`,
    transform: 'translateY(-100%)',
    left: flip ? 'auto' : `${x + 12}px`,
    right: flip ? `${width.value - x + 12}px` : 'auto',
  };
});
</script>
