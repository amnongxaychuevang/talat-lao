<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_sales') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.sales.desc') }}</p>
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
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.sales.totalRevenue') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-accent-500">฿ {{ data?.totalRevenue || '145,200' }}</h3>
          <p class="text-xs mt-2 text-green-500 flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
            +12.5% {{ t('reports.sales.fromLastMonth') }}
          </p>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-accent-500/10' : 'bg-accent-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-accent-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.sales.totalOrders') }}</p>
          <h3 class="text-2xl font-bold mt-1">{{ data?.totalOrders || '342' }}</h3>
          <p class="text-xs mt-2 text-green-500 flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
            +8.2% {{ t('reports.sales.fromLastMonth') }}
          </p>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-blue-500/10' : 'bg-blue-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.sales.avgOrderValue') }}</p>
          <h3 class="text-2xl font-bold mt-1">฿ {{ data?.avgOrderValue || '424' }}</h3>
          <p class="text-xs mt-2 text-gray-500 flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" /></svg>
            0.0% {{ t('reports.sales.fromLastMonth') }}
          </p>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-purple-500/10' : 'bg-purple-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
        </div>
      </div>
    </div>

    <!-- Chart Placeholder -->
    <div class="glass-panel rounded-3xl border p-6 mb-8 animate-fade-in-up" style="animation-delay: 200ms;"
         :class="isDark ? 'border-white/5' : 'border-black/5'">
      <h3 class="text-lg font-bold mb-6">{{ t('reports.sales.chartTitle') }}</h3>
      <div class="h-64 flex items-center justify-center rounded-xl border-2 border-dashed"
           :class="isDark ? 'border-white/10 bg-surface-dark/50' : 'border-black/5 bg-slate-50'">
        <p class="text-sm" :class="isDark ? 'text-gray-500' : 'text-slate-400'">{{ t('reports.sales.chartPlaceholder') }}</p>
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
    const res = await reportService.getSales()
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
