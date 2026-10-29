<template>
  <div class="space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <NuxtLink to="/backoffice" class="text-xs text-gray-400 hover:text-white">{{ t('nav.dashboard') }}</NuxtLink>
          <span class="text-xs text-gray-600">/</span>
          <span class="text-xs text-gray-400">{{ t('nav.products') }}</span>
          <span class="text-xs text-gray-600">/</span>
          <span class="text-xs text-white">{{ t('stock.title') }}</span>
        </div>
        <h2 class="text-2xl font-bold flex items-center gap-3">
          <NuxtLink to="/backoffice" class="text-gray-400 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </NuxtLink>
          {{ t('stock.title') }}
        </h2>
      </div>
    </div>

    <!-- KPI Cards -->
    <div v-if="!isLoading" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      <div class="glass-panel p-4 rounded-xl flex items-center gap-4 border-white/5">
        <div class="w-12 h-12 rounded-lg bg-surface-dark flex items-center justify-center text-blue-400 border border-blue-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
        </div>
        <div>
          <p class="text-xs text-gray-400 mb-1">{{ t('stock.allProducts') }}</p>
          <p class="text-2xl font-bold text-white">{{ products.length }} <span class="text-xs text-gray-500 font-normal">{{ t('expenses.items') }}</span></p>
        </div>
      </div>
      
      <div class="glass-panel p-4 rounded-xl flex items-center gap-4 border-green-500/20">
        <div class="w-12 h-12 rounded-lg bg-surface-dark flex items-center justify-center text-green-400 border border-green-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
        </div>
        <div>
          <p class="text-xs text-gray-400 mb-1">{{ t('stock.readyToSell') }}</p>
          <p class="text-2xl font-bold text-green-400">{{ readyToSell }} <span class="text-xs text-gray-500 font-normal">{{ t('expenses.items') }}</span></p>
        </div>
      </div>

      <div class="glass-panel p-4 rounded-xl flex items-center gap-4 border-yellow-500/20">
        <div class="w-12 h-12 rounded-lg bg-surface-dark flex items-center justify-center text-yellow-400 border border-yellow-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </div>
        <div>
          <p class="text-xs text-gray-400 mb-1">{{ t('stock.lowStock') }}</p>
          <p class="text-2xl font-bold text-yellow-400">{{ lowStock }} <span class="text-xs text-gray-500 font-normal">{{ t('expenses.items') }}</span></p>
        </div>
      </div>

      <div class="glass-panel p-4 rounded-xl flex items-center gap-4 border-red-500/20">
        <div class="w-12 h-12 rounded-lg bg-surface-dark flex items-center justify-center text-red-400 border border-red-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <div>
          <p class="text-xs text-gray-400 mb-1">{{ t('stock.outOfStock') }}</p>
          <p class="text-2xl font-bold text-red-400">{{ outOfStock }} <span class="text-xs text-gray-500 font-normal">{{ t('expenses.items') }}</span></p>
        </div>
      </div>

      <div v-if="isAdmin" class="glass-panel p-4 rounded-xl flex items-center gap-4 border-purple-500/30 md:col-span-3 xl:col-span-1">
        <div class="w-12 h-12 rounded-lg bg-surface-dark flex items-center justify-center text-purple-400 border border-purple-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <div>
          <p class="text-xs text-gray-400 mb-1">{{ t('stock.totalValue') }}</p>
          <p class="text-xl font-bold text-purple-400">฿{{ totalStockValue.toLocaleString(undefined, {minimumFractionDigits: 2}) }}</p>
        </div>
      </div>
    </div>

    <!-- Actions & Table -->
    <div class="glass-panel rounded-2xl flex flex-col overflow-hidden">
      <!-- Toolbar -->
      <div class="p-4 border-b border-white/5 flex flex-wrap gap-4 items-center justify-between bg-surface-dark/30">
        <div class="flex flex-wrap gap-3 flex-1">
          <div class="relative w-full max-w-xs">
            <svg class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="text" v-model="searchQuery" :placeholder="t('common.search')" class="w-full bg-surface-darker border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-accent-500 text-white placeholder-gray-500">
          </div>
        </div>
        
        <div class="flex gap-3">
          <NuxtLink to="/backoffice/stock_import" class="bg-surface-dark border border-white/10 hover:border-accent-500 text-gray-300 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            {{ t('stock.importNew') }}
          </NuxtLink>
        </div>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs text-gray-400 bg-surface-darker/50 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('products.name') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('products.category') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('products.sku') }}</th>
              <th class="px-6 py-4 font-medium text-center">{{ t('stock.remaining') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('products.price') }}</th>
              <th v-if="isAdmin" class="px-6 py-4 font-medium text-right text-purple-400">{{ t('products.costPrice') }}</th>
              <th v-if="isAdmin" class="px-6 py-4 font-medium text-right text-purple-400">{{ t('stock.totalAmount') }}</th>
              <th class="px-6 py-4 font-medium text-center">{{ t('common.status') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-if="isLoading && products.length === 0">
              <td colspan="10" class="px-6 py-8 text-center text-gray-400">{{ t('common.loading') }}</td>
            </tr>
            <tr v-else-if="filteredProducts.length === 0">
              <td colspan="10" class="px-6 py-8 text-center text-gray-400">{{ t('common.noData') }}</td>
            </tr>

            <tr v-for="product in filteredProducts" :key="product.id" class="hover:bg-white/5 transition-colors" :class="{'opacity-50': product.stockQty === 0}">
              <td class="px-6 py-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-lg bg-surface-darker border border-white/5 flex items-center justify-center shrink-0 text-[10px] text-gray-600">IMG</div>
                  <div>
                    <p class="font-bold text-white">{{ product.name }}</p>
                    <p class="text-xs text-gray-500 mt-0.5">{{ product.color ? 'สี: ' + product.color : '' }} {{ product.size ? ' ไซส์: ' + product.size : '' }}</p>
                  </div>
                </div>
              </td>
              <td class="px-6 py-3 text-gray-300">{{ product.category || '-' }}</td>
              <td class="px-6 py-3 text-gray-400 font-mono text-xs">{{ product.sku }}</td>
              <td class="px-6 py-3 text-center font-bold" :class="product.stockQty > 10 ? 'text-white' : (product.stockQty > 0 ? 'text-yellow-400' : 'text-red-400')">
                {{ product.stockQty }}
              </td>
              <td class="px-6 py-3 text-right">฿{{ Number(product.standardPrice).toLocaleString(undefined, {minimumFractionDigits: 2}) }}</td>
              <td v-if="isAdmin" class="px-6 py-3 text-right text-gray-400">฿{{ Number(product.costPrice || 0).toLocaleString(undefined, {minimumFractionDigits: 2}) }}</td>
              <td v-if="isAdmin" class="px-6 py-3 text-right text-purple-400">฿{{ ((product.costPrice || 0) * product.stockQty).toLocaleString(undefined, {minimumFractionDigits: 2}) }}</td>
              <td class="px-6 py-3 text-center">
                <span v-if="product.stockQty > 10" class="inline-flex items-center gap-1.5 text-xs text-green-400"><span class="w-1.5 h-1.5 rounded-full bg-green-500"></span> {{ t('stock.statusReady') }}</span>
                <span v-else-if="product.stockQty > 0" class="inline-flex items-center gap-1.5 text-xs text-yellow-400"><span class="w-1.5 h-1.5 rounded-full bg-yellow-500"></span> {{ t('stock.statusLow') }}</span>
                <span v-else class="inline-flex items-center gap-1.5 text-xs text-red-400"><span class="w-1.5 h-1.5 rounded-full bg-red-500"></span> {{ t('stock.statusOut') }}</span>
              </td>
            </tr>
            
          </tbody>
        </table>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useProducts } from '~/viewmodels/useProducts'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

const { products, isLoading, totalStockValue, fetchProducts } = useProducts()

const token = useCookie('auth_token').value
const getRoleFromToken = () => {
  if (!token) return 'customer'
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return payload.role
  } catch(e) {
    return 'customer'
  }
}
const role = ref(getRoleFromToken())
const isAdmin = computed(() => role.value === 'admin')

const searchQuery = ref('')
const filteredProducts = computed(() => {
  if (!searchQuery.value) return products.value
  const q = searchQuery.value.toLowerCase()
  return products.value.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)))
})

const readyToSell = computed(() => products.value.filter(p => p.stockQty > 10).length)
const lowStock = computed(() => products.value.filter(p => p.stockQty > 0 && p.stockQty <= 10).length)
const outOfStock = computed(() => products.value.filter(p => p.stockQty === 0).length)

onMounted(() => {
  fetchProducts()
})
</script>
