<template>
  <div class="flex flex-col gap-3" :aria-label="title">
    <!-- Header strip + 2-mode switcher (ສັດສ່ວນ & ເສັ້ນໂຄ້ງ) for report charts (e.g., Top 10 Sales) -->
    <div v-if="featured && rows.length" class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <div class="px-2.5 py-1 rounded-md bg-surface-2/80 border border-line flex items-center gap-1.5">
          <span class="text-ink-subtle">{{ $t('chart.total') }}:</span>
          <strong class="font-bold text-ink tnum">{{ format(total) }}</strong>
        </div>
        <div v-if="rows[0]" class="px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 flex items-center gap-1.5 max-w-xs">
          <span class="text-amber-700 dark:text-amber-300 font-bold shrink-0"><AppIcon name="star" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" /> #1:</span>
          <strong class="font-bold text-amber-700 dark:text-amber-300 truncate">{{ rows[0].label }}</strong>
          <span class="text-[11px] font-bold text-amber-600 dark:text-amber-400 tnum shrink-0">({{ shareOf(rows[0].value) }}%)</span>
        </div>
      </div>

      <div class="inline-flex rounded-md border border-line bg-surface-2/60 p-0.5 text-xs">
        <button
          type="button"
          :class="[
            'px-2.5 py-1 rounded font-semibold transition-colors flex items-center gap-1',
            featuredMode === 'donut' ? 'bg-surface text-primary-ink shadow-xs' : 'text-ink-muted hover:text-ink',
          ]"
          @click="featuredMode = 'donut'"
        >
          <span>{{ $t('chart.share') }}</span>
        </button>
        <button
          type="button"
          :class="[
            'px-2.5 py-1 rounded font-semibold transition-colors flex items-center gap-1',
            featuredMode === 'curve' ? 'bg-surface text-primary-ink shadow-xs' : 'text-ink-muted hover:text-ink',
          ]"
          @click="featuredMode = 'curve'"
        >
          <span>{{ $t('chart.curve') }}</span>
        </button>
      </div>
    </div>

    <!-- When featured (10 ອັນດັບຍອດຂາຍ): only 2 modes -> 🍩 ສັດສ່ວນ or 📈 ເສັ້ນໂຄ້ງ -->
    <template v-if="featured">
      <DonutChart
        v-if="featuredMode === 'donut'"
        :rows="rows"
        :title="title"
        :format="format"
      />
      <ColumnChart
        v-else
        :points="columnPoints"
        :title="title"
        :format="format"
        :height="200"
        default-mode="area"
        hide-switcher
      />
    </template>

    <!-- Compact card mode (Dashboard best sellers): Ranked Horizontal Bar Cards -->
    <ul
      v-else
      class="grid grid-cols-1 gap-2"
    >
      <li
        v-for="(row, idx) in rows"
        :key="row.key"
        class="group flex flex-col gap-1.5 px-2.5 py-2 rounded-lg border border-line/70 bg-surface hover:bg-surface-2/50 hover:border-line-strong transition-all text-xs"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span
              :class="[
                'w-6 h-6 rounded-md text-[11px] font-extrabold tnum flex items-center justify-center shrink-0 shadow-2xs',
                idx === 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'
                  : idx === 1
                    ? 'bg-slate-400/15 text-slate-600 dark:text-slate-300 border border-slate-400/35'
                    : idx === 2
                      ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/35'
                      : 'bg-surface-2 text-ink-muted border border-line',
              ]"
            >
              #{{ idx + 1 }}
            </span>
            <div class="min-w-0">
              <span class="block font-bold truncate text-ink group-hover:text-primary-ink transition-colors" :title="row.label">
                {{ row.label }}
              </span>
              <span v-if="row.hint" class="block truncate text-[11px] text-ink-subtle tnum">
                {{ row.hint }}
              </span>
            </div>
          </div>

          <div class="text-right shrink-0">
            <span class="block text-xs font-extrabold text-ink tnum whitespace-nowrap">{{ format(row.value) }}</span>
            <span class="inline-block text-[10px] font-semibold text-ink-subtle tnum">
              {{ $t('chart.share_of_total', { percent: shareOf(row.value) }) }}
            </span>
          </div>
        </div>

        <div class="h-2 rounded-full bg-surface-2 overflow-hidden p-0.5">
          <div
            class="h-full rounded-full transition-all duration-500"
            :style="{
              width: `${max > 0 ? Math.max(3, (Math.max(0, row.value) / max) * 100) : 0}%`,
              background: barGradient(idx),
            }"
            :title="`${row.label}: ${format(row.value)} (${shareOf(row.value)}%)`"
          />
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ColumnChart, { type ColumnPoint } from './ColumnChart.vue';
import DonutChart from './DonutChart.vue';

const { t } = useI18n();

const props = defineProps<{
  rows: { key: string; label: string; value: number; hint?: string }[];
  title: string;
  format: (value: number) => string;
  featured?: boolean;
}>();

const featuredMode = ref<'donut' | 'curve'>('donut');

const rows = computed(() => [...props.rows].sort((x, y) => y.value - x.value));
const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value)));
const total = computed(() => props.rows.reduce((sum, r) => sum + Math.max(0, r.value), 0));

const shareOf = (value: number) => {
  if (total.value <= 0) return 0;
  return Math.round((Math.max(0, value) / total.value) * 1000) / 10;
};

const columnPoints = computed<ColumnPoint[]>(() =>
  rows.value.map((r, i) => ({
    key: r.key,
    label: `#${i + 1} ${r.label.length > 14 ? `${r.label.slice(0, 14)}…` : r.label}`,
    value: r.value,
    details: [
      ...(r.hint ? [{ label: t('chart.details'), value: r.hint }] : []),
      { label: t('chart.share'), value: `${shareOf(r.value)}%` },
    ],
  })),
);

const GRADIENTS = [
  'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)', // #1 Gold
  'linear-gradient(90deg, #3B82F6 0%, #2563EB 100%)', // #2 Blue
  'linear-gradient(90deg, #10B981 0%, #059669 100%)', // #3 Emerald
  'linear-gradient(90deg, #8B5CF6 0%, #7C3AED 100%)', // #4 Purple
  'linear-gradient(90deg, #EC4899 0%, #DB2777 100%)', // #5 Pink
  'linear-gradient(90deg, #06B6D4 0%, #0891B2 100%)', // #6 Cyan
];

const barGradient = (idx: number) => GRADIENTS[idx % GRADIENTS.length]!;
</script>
