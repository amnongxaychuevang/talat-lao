<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_customers') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.customers.desc') }}</p>
      </div>

      <!-- Date Filter -->
      <div class="flex items-center gap-2">
        <select class="px-3 py-2 rounded-xl text-sm border focus:outline-none focus:ring-1 transition-colors"
                :class="isDark ? 'bg-surface-dark border-white/10 text-white focus:border-accent-500 focus:ring-accent-500' : 'bg-white border-black/10 text-slate-700 focus:border-accent-500 focus:ring-accent-500'">
          <option value="month" selected>{{ t('reports.filters.month') }}</option>
          <option value="year">{{ t('reports.filters.year') }}</option>
          <option value="all">{{ t('reports.filters.all') }}</option>
        </select>
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8 animate-fade-in-up" style="animation-delay: 100ms;">
      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.customers.newCustomers') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-accent-500">{{ data?.newCustomers || '45' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-accent-500/10' : 'bg-accent-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-accent-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
        </div>
      </div>

      <div class="glass-panel p-5 rounded-2xl border flex items-center justify-between"
           :class="isDark ? 'border-white/5' : 'border-black/5'">
        <div>
          <p class="text-sm font-medium" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.customers.totalCustomers') }}</p>
          <h3 class="text-2xl font-bold mt-1 text-blue-500">{{ data?.totalCustomers || '1,204' }}</h3>
        </div>
        <div class="p-3 rounded-full" :class="isDark ? 'bg-blue-500/10' : 'bg-blue-50'">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
        </div>
      </div>
    </div>

    <!-- Table Placeholder -->
    <div class="glass-panel rounded-3xl border overflow-hidden animate-fade-in-up" style="animation-delay: 200ms;"
         :class="isDark ? 'border-white/5' : 'border-black/5'">
      <div class="p-6 border-b flex justify-between items-center" :class="isDark ? 'border-white/5' : 'border-black/5'">
        <h3 class="text-lg font-bold">{{ t('reports.customers.tableTitle') }}</h3>
      </div>
      <div class="p-10 flex flex-col items-center justify-center text-center">
        <p class="text-sm font-medium" :class="isDark ? 'text-gray-300' : 'text-slate-600'">{{ t('reports.customers.tablePlaceholder') }}</p>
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
    const res = await reportService.getCustomers()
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
