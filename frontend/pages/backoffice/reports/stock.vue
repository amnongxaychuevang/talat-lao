<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_stock') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.stock.desc') }}</p>
      </div>

      <!-- Export Button -->
      <div class="flex items-center gap-2">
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
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.stock.totalValue') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-accent-500">฿ {{ data?.totalValue || '320,500' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-accent-500/10' : 'bg-accent-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-accent-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.stock.totalItems') }}</p>
          <h3 class="text-2xl font-bold mt-1">{{ data?.totalItems || '4,231' }} {{ t('reports.stock.items') }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-blue-500/10' : 'bg-blue-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.stock.lowStock') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-red-500">{{ data?.lowStockAlerts || '12' }} {{ t('reports.stock.items') }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-red-500/10' : 'bg-red-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </div>
      </div>
    </div>

    <!-- Table Placeholder -->
    <div class="glass-panel rounded-3xl border overflow-hidden animate-fade-in-up" style="animation-delay: 200ms;"
         :class="isDark ? 'border-white/5' : 'border-black/5'">
      <div class="p-6 border-b" :class="isDark ? 'border-white/5' : 'border-black/5'">
        <h3 class="text-lg font-bold">{{ t('reports.stock.tableTitle') }}</h3>
      </div>
      <div class="p-10 flex flex-col items-center justify-center text-center">
        <div class="p-4 rounded-full mb-4" :class="isDark ? 'bg-surface-dark' : 'bg-slate-100'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" :class="isDark ? 'text-gray-500' : 'text-slate-400'" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
        </div>
        <p class="text-sm font-medium" :class="isDark ? 'text-gray-300' : 'text-slate-600'">{{ t('reports.stock.tablePlaceholder') }}</p>
        <p class="text-xs mt-1 max-w-sm" :class="isDark ? 'text-gray-500' : 'text-slate-500'">{{ t('reports.stock.tableDesc') }}</p>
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
    const res = await reportService.getStock()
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
