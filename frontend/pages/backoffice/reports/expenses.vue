<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_expenses') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.expenses.desc') }}</p>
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
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 animate-fade-in-up" style="animation-delay: 100ms;">
      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.expenses.totalExpenses') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-red-500">฿ {{ data?.totalExpenses || '45,200' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-red-500/10' : 'bg-red-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
      </div>
      
      <!-- Additional Metric Cards Placeholder -->
      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.expenses.highestCategory') }}</p>
          <h3 class="text-lg font-bold mt-1 text-orange-500">{{ data?.highestCategory || 'Utilities' }}</h3>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in-up" style="animation-delay: 200ms;">
      <!-- Chart Placeholder -->
      <div class="glass-panel rounded-3xl border p-6"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <h3 class="text-lg font-bold mb-6">{{ t('reports.expenses.chartTitle') }}</h3>
        <div class="h-64 flex items-center justify-center rounded-xl border-2 border-dashed"
             :class="isDark ? 'border-white/10 bg-surface-dark/50' : 'border-black/5 bg-slate-50'">
          <p class="text-sm" :class="isDark ? 'text-gray-500' : 'text-slate-400'">{{ t('reports.expenses.chartPlaceholder') }}</p>
        </div>
      </div>

      <!-- Table Placeholder -->
      <div class="glass-panel rounded-3xl border overflow-hidden"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div class="p-6 border-b" :class="isDark ? 'border-white/5' : 'border-black/5'">
          <h3 class="text-lg font-bold">{{ t('reports.expenses.tableTitle') }}</h3>
        </div>
        <div class="p-10 flex flex-col items-center justify-center text-center">
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-300' : 'text-slate-600'">{{ t('reports.expenses.tablePlaceholder') }}</p>
        </div>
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
    const res = await reportService.getExpenses()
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
