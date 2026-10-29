<template>
  <div class="space-y-6 animate-fade-in-up">
    <!-- Header -->
    <div>
      <h2 class="text-2xl font-bold">{{ t('dashboard.title') }}</h2>
      <p class="text-gray-400 mt-1">{{ t('common.welcome') }}</p>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="flex items-center justify-center py-20">
      <div class="animate-spin w-8 h-8 border-2 border-accent-500 border-t-transparent rounded-full"></div>
    </div>

    <template v-else-if="stats">
      <!-- Top KPI Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- Total Customers -->
        <div class="glass-panel p-5 rounded-2xl flex flex-col relative overflow-hidden group">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-8 h-8 rounded-lg bg-green-500/20 text-green-400 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
            </div>
            <p class="text-sm text-gray-400 font-medium">{{ t('dashboard.totalCustomers') }}</p>
          </div>
          <h3 class="text-3xl font-black text-white">{{ stats.totalCustomers.toLocaleString() }}</h3>
          <p class="text-xs text-green-400 mt-2">+{{ stats.newCustomers }} {{ t('dashboard.newThisMonth') }}</p>
        </div>

        <!-- New Customers -->
        <div class="glass-panel p-5 rounded-2xl flex flex-col relative overflow-hidden group">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
            </div>
            <p class="text-sm text-gray-400 font-medium">{{ t('dashboard.newCustomers') }}</p>
          </div>
          <h3 class="text-3xl font-black text-white">{{ stats.newCustomers.toLocaleString() }}</h3>
        </div>

        <!-- Total Revenue -->
        <div class="glass-panel p-5 rounded-2xl flex flex-col relative overflow-hidden group border-accent-500/30">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-8 h-8 rounded-lg bg-yellow-500/20 text-yellow-400 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <p class="text-sm text-gray-400 font-medium">{{ t('dashboard.totalRevenue') }}</p>
          </div>
          <h3 class="text-3xl font-black text-white">{{ formatCurrency(stats.totalRevenue) }}</h3>
        </div>

        <!-- Total Orders -->
        <div class="glass-panel p-5 rounded-2xl flex flex-col relative overflow-hidden group">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
            </div>
            <p class="text-sm text-gray-400 font-medium">{{ t('dashboard.totalOrders') }}</p>
          </div>
          <h3 class="text-3xl font-black text-white">{{ stats.totalOrders.toLocaleString() }}</h3>
        </div>
      </div>

      <!-- Financial KPI Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-green-500/20">
          <div>
            <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{{ t('dashboard.revenueLabel') }}</p>
            <p class="text-lg font-bold text-white">{{ formatCurrency(stats.totalRevenue) }}</p>
          </div>
          <div class="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center text-green-400">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-red-500/20">
          <div>
            <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{{ t('dashboard.costLabel') }}</p>
            <p class="text-lg font-bold text-white">{{ formatCurrency(stats.totalCost) }}</p>
          </div>
          <div class="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-400">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-yellow-500/20">
          <div>
            <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Gross Margin</p>
            <p class="text-lg font-bold text-white">{{ stats.grossMargin }}%</p>
          </div>
          <div class="w-10 h-10 rounded-full bg-yellow-500/10 flex items-center justify-center text-yellow-400">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-accent-500/30">
          <div>
            <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{{ t('dashboard.netProfitLabel') }}</p>
            <p class="text-lg font-bold" :class="stats.netProfit >= 0 ? 'text-accent-400' : 'text-red-400'">{{ formatCurrency(stats.netProfit) }}</p>
          </div>
          <div class="w-10 h-10 rounded-full bg-accent-500/10 flex items-center justify-center text-accent-400">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-orange-500/20">
          <div>
            <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{{ t('dashboard.expensesLabel') }}</p>
            <p class="text-lg font-bold text-orange-400">{{ formatCurrency(stats.totalExpenses) }}</p>
          </div>
          <div class="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center text-orange-400">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
          </div>
        </div>
      </div>

      <!-- Stock Value -->
      <div class="glass-panel p-4 rounded-xl flex items-center justify-between border-blue-500/20 max-w-xs">
        <div>
          <p class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{{ t('dashboard.stockValue') }}</p>
          <p class="text-lg font-bold text-white">{{ formatCurrency(stats.stockValue) }}</p>
        </div>
        <div class="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
        </div>
      </div>

      <!-- Lists Section -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-12">
        <!-- Top Selling -->
        <div class="glass-panel rounded-2xl flex flex-col overflow-hidden">
          <div class="p-5 border-b border-white/5 flex justify-between items-center">
            <h3 class="font-bold">{{ t('dashboard.topProducts') }}</h3>
            <NuxtLink to="/backoffice/products" class="text-xs text-accent-400 hover:text-white transition-colors">&gt;</NuxtLink>
          </div>
          <div class="p-0">
            <table v-if="stats.topProducts.length > 0" class="w-full text-left text-sm">
              <thead class="text-xs text-gray-500 bg-surface-dark/50">
                <tr>
                  <th class="px-5 py-3 font-medium">{{ t('dashboard.rank') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('dashboard.product') }}</th>
                  <th class="px-5 py-3 font-medium text-right">{{ t('dashboard.sales') }}</th>
                  <th class="px-5 py-3 font-medium text-right">{{ t('dashboard.qty') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5">
                <tr v-for="p in stats.topProducts" :key="p.id" class="hover:bg-white/5 transition-colors">
                  <td class="px-5 py-3 text-gray-400">{{ p.rank }}</td>
                  <td class="px-5 py-3 font-medium">{{ p.name }}</td>
                  <td class="px-5 py-3 text-right">{{ formatCurrency(p.totalRevenue) }}</td>
                  <td class="px-5 py-3 text-right text-green-400">{{ p.totalQty }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="px-5 py-8 text-center text-gray-500 text-sm">{{ t('dashboard.noSalesData') }}</div>
          </div>
        </div>

        <!-- Stock Alerts -->
        <div class="glass-panel rounded-2xl flex flex-col overflow-hidden">
          <div class="p-5 border-b border-white/5 flex justify-between items-center">
            <h3 class="font-bold text-red-400 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              {{ t('dashboard.stockAlerts') }}
            </h3>
            <NuxtLink to="/backoffice/stock" class="text-xs text-accent-400 hover:text-white transition-colors">&gt;</NuxtLink>
          </div>
          <div class="p-0">
            <table v-if="stats.stockAlerts.length > 0" class="w-full text-left text-sm">
              <thead class="text-xs text-gray-500 bg-surface-dark/50">
                <tr>
                  <th class="px-5 py-3 font-medium">{{ t('dashboard.product') }}</th>
                  <th class="px-5 py-3 font-medium text-center">{{ t('dashboard.remainingStock') }}</th>
                  <th class="px-5 py-3 font-medium text-right">{{ t('dashboard.status') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5">
                <tr v-for="item in stats.stockAlerts" :key="item.id" class="hover:bg-white/5 transition-colors">
                  <td class="px-5 py-3 font-medium">
                    {{ item.name }}
                    <span v-if="item.color || item.size" class="text-xs text-gray-500 block">{{ [item.color, item.size].filter(Boolean).join(' | ') }}</span>
                  </td>
                  <td class="px-5 py-3 text-center font-bold" :class="item.stock_qty === 0 ? 'text-red-400' : 'text-yellow-400'">{{ item.stock_qty }} {{ t('dashboard.pcs') }}</td>
                  <td class="px-5 py-3 text-right">
                    <span v-if="item.status === 'out_of_stock'" class="bg-red-500/10 text-red-400 px-2 py-1 rounded-md text-[10px] uppercase font-bold border border-red-500/20">{{ t('dashboard.outOfStockBadge') }}</span>
                    <span v-else class="bg-yellow-500/10 text-yellow-400 px-2 py-1 rounded-md text-[10px] uppercase font-bold border border-yellow-500/20">{{ t('dashboard.lowStockBadge') }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <div v-else class="px-5 py-8 text-center text-gray-500 text-sm">{{ t('dashboard.stockNormal') }}</div>
          </div>
        </div>
      </div>
    </template>

    <!-- Error State -->
    <div v-else-if="error" class="text-center py-20 text-red-400">
      <p>{{ t('dashboard.loadError') }}</p>
      <p class="text-sm text-gray-500 mt-1">{{ error }}</p>
      <button @click="loadStats" class="mt-4 px-4 py-2 bg-accent-500 text-black rounded-xl text-sm font-bold">{{ t('dashboard.retry') }}</button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getDashboardStats } from '~/services/dashboardService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

const stats = ref(null)
const isLoading = ref(true)
const error = ref(null)

const formatCurrency = (val) => {
  return '฿' + Number(val).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

const loadStats = async () => {
  isLoading.value = true
  error.value = null
  try {
    stats.value = await getDashboardStats()
  } catch (e) {
    error.value = e.message
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadStats()
})
</script>

<style scoped>
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-in-up {
  animation: fadeInUp 0.4s ease-out forwards;
}
</style>
