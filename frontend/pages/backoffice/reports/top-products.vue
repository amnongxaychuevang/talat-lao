<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in-up">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ t('nav.reports_top_products') }}</h1>
        <p class="text-sm mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('reports.topProducts.desc') }}</p>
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

    <!-- Table Placeholder -->
    <div class="glass-panel rounded-3xl border overflow-hidden animate-fade-in-up" style="animation-delay: 100ms;"
         :class="isDark ? 'border-white/5' : 'border-black/5'">
      <div class="p-6 border-b flex justify-between items-center" :class="isDark ? 'border-white/5' : 'border-black/5'">
        <h3 class="text-lg font-bold">{{ t('reports.topProducts.tableTitle') }}</h3>
      </div>
      <div class="p-10 flex flex-col items-center justify-center text-center">
        <p class="text-sm font-medium" :class="isDark ? 'text-gray-300' : 'text-slate-600'">{{ t('reports.topProducts.tablePlaceholder') }}</p>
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

const data = ref([])
const pending = ref(true)

const fetchData = async () => {
  try {
    const res = await reportService.getTopProducts()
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
