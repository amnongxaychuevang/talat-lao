<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('orders.title') }}</h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('orders.description') }}</p>
      </div>
      
      <div class="flex items-center gap-3">
        <button class="bg-surface-dark border border-white/10 hover:border-white/30 px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
          {{ t('common.filterStatus') }}
        </button>
        <NuxtLink to="/backoffice/pos" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(20,184,166,0.3)]">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
          {{ t('orders.createNew') }}
        </NuxtLink>
      </div>
    </div>

    <!-- Status Tabs -->
    <div class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
      <button class="px-4 py-2 rounded-full text-sm font-bold bg-accent-500/10 text-accent-400 border border-accent-500/20 whitespace-nowrap">{{ t('common.all') }} ({{ orders.length }})</button>
      <button class="px-4 py-2 rounded-full text-sm font-bold bg-surface-dark text-gray-400 border border-white/5 hover:border-white/10 whitespace-nowrap">{{ t('orders.status.pending_payment') }} ({{ getCountByStatus('pending_payment') }})</button>
      <button class="px-4 py-2 rounded-full text-sm font-bold bg-surface-dark text-gray-400 border border-white/5 hover:border-white/10 whitespace-nowrap">{{ t('orders.status.checking_slip') }} ({{ getCountByStatus('checking_slip') }})</button>
      <button class="px-4 py-2 rounded-full text-sm font-bold bg-surface-dark text-gray-400 border border-white/5 hover:border-white/10 whitespace-nowrap">{{ t('orders.status.paid') }} ({{ getCountByStatus('paid') }})</button>
      <button class="px-4 py-2 rounded-full text-sm font-bold bg-surface-dark text-gray-400 border border-white/5 hover:border-white/10 whitespace-nowrap">{{ t('orders.status.shipped') }} ({{ getCountByStatus('shipped') }})</button>
    </div>

    <div v-if="isLoading" class="text-center text-gray-400 py-12">
      {{ t('common.loading') }}
    </div>

    <!-- Data Table -->
    <div v-else class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('common.date') }} / {{ t('orders.orderNo') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('customers.name') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('common.total') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('common.status') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('common.shipping') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('common.action') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-if="orders.length === 0">
              <td colspan="6" class="px-6 py-8 text-center text-gray-500">
                {{ t('orders.noOrders') }}
              </td>
            </tr>

            <tr v-for="order in orders" :key="order.id" class="hover:bg-white/5 transition-colors group" :class="{ 'opacity-60': order.status === 'cancelled' }">
              <td class="px-6 py-4">
                <p class="font-mono text-white font-bold text-sm">{{ order.orderNo }}</p>
                <p class="text-[10px] text-gray-500">{{ new Date(order.createdAt).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="text-white font-medium">{{ order.customer?.username || 'Guest' }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="font-bold text-white">฿{{ (order.totalAmount + order.shippingCost - order.discount).toLocaleString() }}</p>
              </td>
              <td class="px-6 py-4">
                <span :class="getStatusBadgeClass(order.status)" class="px-2 py-1 rounded text-[10px] font-bold border">
                  {{ getStatusText(order.status) }}
                </span>
              </td>
              <td class="px-6 py-4 text-xs">
                <p v-if="order.courier" class="text-gray-400 font-bold uppercase">{{ order.courier }}</p>
                <p v-else class="text-gray-500">-</p>
                <p v-if="order.trackingNo" class="text-accent-400 font-mono mt-0.5">{{ order.trackingNo }}</p>
              </td>
              <td class="px-6 py-4 text-right flex items-center justify-end gap-2">
                <NuxtLink v-if="order.status === 'paid'" :to="`/backoffice/pack/${order.id}`" class="text-blue-400 hover:text-white text-xs font-bold bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-500/20 transition-colors">{{ t('orders.action.pack') }}</NuxtLink>
                <NuxtLink :to="`/backoffice/orders/${order.id}`" class="text-accent-400 hover:text-white text-xs font-bold bg-accent-500/10 px-3 py-1.5 rounded-lg border border-accent-500/20 transition-colors">{{ t('common.details') }}</NuxtLink>
              </td>
            </tr>

          </tbody>
        </table>
      </div>
      
      <!-- Pagination Mock -->
      <div class="p-4 border-t border-white/5 flex items-center justify-between">
        <p class="text-xs text-gray-500">{{ t('common.pagination.showingAll') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { orderService } from '~/services/orderService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

const orders = ref([])
const isLoading = ref(true)

const fetchOrders = async () => {
  try {
    const res = await orderService.getAllOrders()
    if (res.success) {
      orders.value = res.data
    }
  } catch (error) {
    console.error('Failed to fetch orders:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchOrders()
})

const getCountByStatus = (status) => {
  return orders.value.filter(o => o.status === status).length
}

const getStatusBadgeClass = (status) => {
  switch(status) {
    case 'pending_payment': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
    case 'paid': return 'bg-blue-500/10 text-blue-400 border-blue-500/30'
    case 'confirmed': return 'bg-purple-500/10 text-purple-400 border-purple-500/30'
    case 'packed': return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
    case 'shipped': return 'bg-green-500/10 text-green-400 border-green-500/30'
    case 'pack_failed': return 'bg-red-500/10 text-red-400 border-red-500/30'
    case 'cancelled': return 'bg-gray-500/10 text-gray-400 border-gray-500/30'
    default: return 'bg-gray-500/10 text-gray-400 border-gray-500/30'
  }
}

const getStatusText = (status) => {
  switch(status) {
    case 'pending_payment': return t('orders.status.pending_payment')
    case 'paid': return t('orders.status.paid')
    case 'confirmed': return t('orders.status.confirmed')
    case 'packed': return t('orders.status.packed')
    case 'shipped': return t('orders.status.shipped')
    case 'pack_failed': return t('orders.status.pack_failed')
    case 'cancelled': return t('orders.status.cancelled')
    default: return status
  }
}
</script>
