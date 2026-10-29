<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_profit_loss') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.profitLoss.desc') }}</p>
      </div>

      <!-- Date Filter -->
      <div class="flex items-center gap-2">
        <select class="px-3 py-2 rounded-xl text-sm border focus:outline-none focus:ring-1 transition-colors"
                :class="isDark ? 'bg-surface-dark border-white/10 text-white focus:border-accent-500 focus:ring-accent-500' : 'bg-white border-black/10 text-slate-700 focus:border-accent-500 focus:ring-accent-500'">
          <option value="today">{{ t('reports.filters.today') }}</option>
          <option value="week">{{ t('reports.filters.week') }}</option>
          <option value="month" selected>{{ t('reports.filters.month') }}</option>
          <option value="year">{{ t('reports.filters.year') }}</option>
        </select>
        <button class="px-4 py-2 rounded-xl text-sm font-medium transition-all"
                :class="isDark ? 'bg-surface-dark border border-white/10 text-gray-300 hover:text-white hover:border-white/20' : 'bg-white border border-black/10 text-slate-600 hover:text-slate-900 hover:bg-slate-50'">
          {{ t('reports.filters.export') }}
        </button>
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 animate-fade-in-up" style="animation-delay: 100ms;">
      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.profitLoss.grossRevenue') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-accent-500">฿ {{ data?.grossRevenue || '145,200' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-accent-500/10' : 'bg-accent-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-accent-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.profitLoss.totalCosts') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-red-500">฿ {{ data?.totalCosts || '98,500' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-red-500/10' : 'bg-red-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.profitLoss.netProfit') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-green-500">฿ {{ data?.netProfit || '46,700' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-green-500/10' : 'bg-green-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
      </div>
    </div>

    <!-- Chart Placeholder -->
    <div class="glass-panel rounded-3xl border p-6 mb-8 animate-fade-in-up" style="animation-delay: 200ms;"
         :class="isDark ? 'border-white/5' : 'border-black/5'">
      <h3 class="text-lg font-bold mb-6">{{ t('reports.profitLoss.chartTitle') }}</h3>
      <div class="h-64 flex items-center justify-center rounded-xl border-2 border-dashed"
           :class="isDark ? 'border-white/10 bg-surface-dark/50' : 'border-black/5 bg-slate-50'">
        <p class="text-sm" :class="isDark ? 'text-gray-500' : 'text-slate-400'">{{ t('reports.profitLoss.chartPlaceholder') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'admin'
})

import { ref, onMounted } from 'vue'
import { reportService } from '~/services/reportService'

const { t } = useI18n()
const { isDark } = useColorMode()

const data = ref({})
const pending = ref(true)

const fetchData = async () => {
  try {
    const res = await reportService.getProfitLoss()
    if (res.success) {
      data.value = res.data
    }
  } catch(e) {
    console.error(e)
  } finally {
    pending.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>
