<template>
  <div class="max-w-4xl mx-auto space-y-6 animate-fade-in-up pb-12 pt-6">
    <div class="flex items-center gap-4 mb-6">
      <NuxtLink to="/" class="w-10 h-10 rounded-full bg-surface-dark hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      </NuxtLink>
      <h2 class="text-2xl font-black text-white tracking-tight">{{ t('myOrders.title') }}</h2>
    </div>

    <div v-if="isLoading" class="text-center text-gray-400 py-12">
      {{ t('myOrders.loading') }}
    </div>
    <div v-else-if="orders.length === 0" class="text-center text-gray-400 py-12 bg-surface-dark/50 rounded-3xl border border-white/5">
      {{ t('myOrders.noOrders') }}
    </div>
    <div v-else class="space-y-4">
      
      <!-- Real Order Card -->
      <div v-for="order in orders" :key="order.id" class="glass-panel p-6 rounded-3xl border-white/5 hover:border-white/10 transition-colors" :class="{ 'opacity-70': order.status === 'pending_payment' }">
        <div class="flex justify-between items-start mb-4">
          <div>
            <p class="text-xs text-gray-400 mb-1">{{ new Date(order.createdAt).toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }}</p>
            <h3 class="font-bold text-lg text-white">{{ order.orderNo }}</h3>
          </div>
          <span :class="getStatusBadgeClass(order.status)" class="px-3 py-1 rounded-full text-xs font-bold border">
            {{ getStatusText(order.status) }}
          </span>
        </div>

        <div class="bg-surface-dark/50 border border-white/5 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-white/5 rounded-lg flex items-center justify-center shrink-0">
               <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
            </div>
            <div>
              <p class="text-sm font-bold text-white">{{ t('pack.productItems') }} {{ order.items.length }} {{ t('common.items') }}</p>
              <p class="text-xs text-gray-400">{{ t('pos.netTotal') }} ฿{{ (order.totalAmount + order.shippingCost - order.discount).toLocaleString() }}</p>
            </div>
          </div>
          
          <div v-if="order.trackingNo" class="md:text-right border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6">
            <p class="text-[10px] text-gray-400 mb-0.5">เลขพัสดุ ({{ order.courier.toUpperCase() }})</p>
            <div class="flex items-center gap-2">
              <span class="font-mono text-accent-400 font-bold">{{ order.trackingNo }}</span>
            </div>
          </div>
          <div v-else-if="order.status === 'pending_payment'" class="md:text-right">
             <button class="bg-accent-500/20 text-accent-400 px-4 py-2 rounded-lg text-xs font-bold hover:bg-accent-500 hover:text-surface-darker transition-colors">{{ t('myOrders.buttonPay') }}</button>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '~/viewmodels/useAuth'
import { orderService } from '~/services/orderService'
import { useI18n } from '@/composables/useI18n'

definePageMeta({
  layout: 'customer'
})

const router = useRouter()
const { isAuthenticated } = useAuth()
const { t } = useI18n()
const orders = ref([])
const isLoading = ref(true)

onMounted(async () => {
  if (!isAuthenticated.value) {
    router.push('/login')
    return
  }

  try {
    const res = await orderService.getMyOrders()
    if (res.success) {
      orders.value = res.data
    }
  } catch (error) {
    console.error('Failed to fetch orders:', error)
  } finally {
    isLoading.value = false
  }
})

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
    case 'pending_payment': return t('myOrders.status.pending_payment')
    case 'paid': return t('myOrders.status.paid')
    case 'confirmed': return t('myOrders.status.confirmed')
    case 'packed': return t('myOrders.status.packed')
    case 'shipped': return t('myOrders.status.shipped')
    case 'pack_failed': return t('myOrders.status.pack_failed')
    case 'cancelled': return t('myOrders.status.cancelled')
    default: return status
  }
}
</script>
