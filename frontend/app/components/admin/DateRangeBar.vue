<template>
  <div class="flex flex-wrap items-center gap-2 print:hidden">
    <button v-for="p in presets" :key="p.key" type="button" class="btn-ghost px-2.5 text-xs" @click="apply(p.from(), p.to())">{{ $t(`range.${p.key}`) }}</button>
    <input :value="from" type="date" class="input-field w-auto text-xs" :aria-label="$t('range.from')" @change="apply(($event.target as HTMLInputElement).value, to)" >
    <span class="text-ink-subtle">–</span>
    <input :value="to" type="date" class="input-field w-auto text-xs" :aria-label="$t('range.to')" @change="apply(from, ($event.target as HTMLInputElement).value)" >
  </div>
</template>

<script setup lang="ts">
import { shopToday } from '../../composables/useFormat';

defineProps<{ from: string; to: string }>();
const emit = defineEmits<{ (e: 'change', range: { from: string; to: string }): void }>();

// Dates are shop days (Bangkok), as YYYY-MM-DD.
const shift = (day: string, days: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
const lastMonthEnd = () => shift(monthStart(shopToday()), -1);

const presets = [
  { key: 'today', from: () => shopToday(), to: () => shopToday() },
  { key: 'last7', from: () => shift(shopToday(), -6), to: () => shopToday() },
  { key: 'this_month', from: () => monthStart(shopToday()), to: () => shopToday() },
  { key: 'last_month', from: () => monthStart(lastMonthEnd()), to: () => lastMonthEnd() },
  { key: 'this_year', from: () => `${shopToday().slice(0, 4)}-01-01`, to: () => shopToday() },
];

const apply = (from: string, to: string) => {
  if (from && to && from <= to) emit('change', { from, to });
};
</script>
