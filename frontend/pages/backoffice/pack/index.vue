<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('pack.queueTitle') }}</h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('pack.queueDesc') }}</p>
      </div>

      <div class="relative w-64">
        <input type="text" v-model="searchQuery" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-accent-500 pl-10" :placeholder="t('pack.searchOrder')">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="flex justify-center py-16">
      <div class="animate-spin w-8 h-8 border-2 border-accent-500 border-t-transparent rounded-full"></div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="text-center py-16 text-red-400">
      <p>{{ error }}</p>
      <button @click="fetchOrders" class="mt-4 px-4 py-2 bg-accent-500 text-black rounded-xl text-sm font-bold">{{ t('common.retry') }}</button>
    </div>

    <!-- Data Table -->
    <div v-else class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('pack.orderNo') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('pack.customer') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('pack.qty') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('pack.courier') }}</th>
              <th class="px-6 py-4 font-medium text-center">{{ t('common.status') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('pack.action') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            <tr v-if="filteredOrders.length === 0">
              <td colspan="6" class="px-6 py-10 text-center text-gray-500">{{ t('pack.emptyQueue') }}</td>
            </tr>
            <tr v-for="(order, index) in filteredOrders" :key="order.id"
                class="hover:bg-white/5 transition-colors group"
                :class="{ 'opacity-60': order.status === 'packed' }">
              <td class="px-6 py-4">
                <p class="font-mono text-white font-bold text-sm">#{{ index + 1 }} : {{ order.orderNo }}</p>
                <p class="text-[10px] text-gray-400">{{ formatDate(order.createdAt) }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="font-medium text-white">{{ order.customer?.username || 'Guest' }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="font-bold text-white">{{ getTotalQty(order) }} {{ t('stock.pcs') }}</p>
                <p class="text-[10px] text-gray-500">{{ order.items?.length || 0 }} {{ t('pack.productItems') }}</p>
              </td>
              <td class="px-6 py-4">
                <span class="bg-blue-500/10 text-blue-400 px-2 py-1 rounded text-[10px] font-bold uppercase">{{ order.courier || '-' }}</span>
              </td>
              <td class="px-6 py-4 text-center">
                <span v-if="order.status === 'paid'" class="bg-yellow-500/10 text-yellow-400 px-2 py-1 rounded text-[10px] font-bold border border-yellow-500/20">{{ t('pack.waitingPack') }}</span>
                <span v-else-if="order.status === 'packed'" class="bg-green-500/10 text-green-400 px-2 py-1 rounded text-[10px] font-bold border border-green-500/20">{{ t('pack.packedStatus') }}</span>
                <span v-else class="bg-indigo-500/10 text-indigo-400 px-2 py-1 rounded text-[10px] font-bold border border-indigo-500/20">{{ order.status }}</span>
              </td>
              <td class="px-6 py-4 text-right">
                <NuxtLink :to="`/backoffice/pack/${order.id}`"
                          :class="order.status === 'paid' ? 'text-surface-darker hover:bg-accent-400 bg-accent-500' : 'text-gray-400 hover:text-white bg-surface-dark border border-white/10'"
                          class="text-xs font-bold px-4 py-2 rounded-lg transition-colors">
                  {{ order.status === 'paid' ? t('pack.goPack') : t('pack.viewDetails') }}
                </NuxtLink>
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
import { orderService } from '~/services/orderService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()
const orders = ref([])
const isLoading = ref(true)
const error = ref(null)
const searchQuery = ref('')

const fetchOrders = async () => {
  isLoading.value = true
  error.value = null
  try {
    // Debug: log token role
    const token = useCookie('auth_token').value
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        console.log('[Pack] Current user role:', payload.role, '| userId:', payload.userId)
      } catch(e) { console.warn('Cannot decode token') }
    } else {
      console.warn('[Pack] No auth token found!')
    }

    const res = await orderService.getAllOrders()
    if (res.success) {
      // Show only paid (waiting to pack) and packed orders
      orders.value = res.data.filter(o => ['paid', 'packed', 'confirmed'].includes(o.status))
    }
  } catch (e) {
    // $fetch throws FetchError - actual message is in e.data.message
    const msg = e?.data?.message || e?.message || t('pack.fetchError')
    console.error('[Pack] fetchOrders error:', e)
    error.value = msg
  } finally {
    isLoading.value = false
  }
}

const filteredOrders = computed(() => {
  if (!searchQuery.value) return orders.value
  const q = searchQuery.value.toLowerCase()
  return orders.value.filter(o => o.orderNo.toLowerCase().includes(q) || (o.customer?.username || '').toLowerCase().includes(q))
})

const getTotalQty = (order) => {
  return order.items?.reduce((sum, item) => sum + item.qty, 0) || 0
}

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleString('th-TH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

onMounted(() => {
  fetchOrders()
})
</script>
