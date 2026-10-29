<template>
  <div class="max-w-6xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-4">
        <NuxtLink to="/backoffice/orders" class="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </NuxtLink>
        <div v-if="order">
          <h2 class="text-2xl font-bold flex items-center gap-3">
            รายละเอียดบิล
            <span class="text-accent-400 text-lg font-mono">{{ order.orderNo }}</span>
          </h2>
          <div class="flex items-center gap-2 mt-1">
            <span class="text-xs text-gray-400">สั่งซื้อเมื่อ: {{ formatDate(order.createdAt) }}</span>
            <span class="text-xs text-gray-600">|</span>
            <span class="text-xs text-gray-400">สถานะล่าสุด: {{ getStatusText(order.status) }}</span>
          </div>
        </div>
      </div>
      
      <div v-if="order" class="flex items-center gap-2">
        <span :class="getStatusBadgeClass(order.status)" class="px-3 py-1 rounded-full text-xs font-bold border">{{ getStatusText(order.status) }}</span>
        
        <button v-if="order.status === 'pending_payment'" @click="handleUpdateStatus('cancelled')" class="ml-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">
          ยกเลิกบิล
        </button>
      </div>
    </div>

    <div v-if="isLoading" class="text-center py-20 text-gray-400">
      กำลังโหลดข้อมูลออเดอร์...
    </div>
    
    <div v-else-if="!order" class="text-center py-20 text-gray-400">
      ไม่พบข้อมูลออเดอร์
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      <!-- Left Column: Customer & Payment Info -->
      <div class="space-y-6">
        
        <!-- Customer Info -->
        <div class="glass-panel p-6 rounded-2xl flex flex-col gap-4 border-white/5 relative overflow-hidden">
          <h3 class="font-bold border-b border-white/5 pb-2">ข้อมูลลูกค้าและการจัดส่ง</h3>
          
          <div class="space-y-3">
            <div class="flex gap-3">
              <div class="w-10 h-10 rounded-full bg-surface-dark flex items-center justify-center shrink-0 text-gray-400 font-bold uppercase">
                {{ order.customer?.username?.charAt(0) || 'G' }}
              </div>
              <div>
                <p class="font-bold text-white">{{ order.customer?.username || 'Guest' }}</p>
                <p class="text-xs text-gray-400 mt-0.5">Customer ID: {{ order.customer?.id || '-' }}</p>
              </div>
            </div>
            
            <div class="bg-surface-dark/50 p-3 rounded-xl border border-white/5">
              <p class="text-xs text-gray-400 mb-1 flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                ที่อยู่จัดส่ง
              </p>
              <p class="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">{{ order.shippingAddress }}</p>
            </div>
            
            <p v-if="order.note" class="text-[10px] text-gray-500">หมายเหตุจากลูกค้า: {{ order.note }}</p>
            <p v-else class="text-[10px] text-gray-500">ไม่มีหมายเหตุเพิ่มเติม</p>
          </div>
        </div>

        <!-- Payment Info -->
        <div class="glass-panel p-6 rounded-2xl flex flex-col gap-4 border-white/5">
          <h3 class="font-bold border-b border-white/5 pb-2">สถานะการชำระเงิน</h3>
          
          <div v-if="order.status === 'pending_payment'">
            <div class="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 text-center">
              <p class="text-yellow-400 font-bold mb-2">ลูกค้ารอชำระเงิน</p>
              <p class="text-xs text-gray-400 mb-4">ยอดโอน: ฿{{ (order.totalAmount + order.shippingCost).toLocaleString() }}</p>
              <button @click="handleUpdateStatus('paid')" :disabled="isUpdating" class="bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-surface-darker border border-green-500/30 px-4 py-2 rounded-lg text-sm font-bold transition-colors w-full disabled:opacity-50">
                {{ isUpdating ? 'กำลังอัปเดต...' : 'ยืนยันยอดเงิน (Confirm Payment)' }}
              </button>
            </div>
          </div>
          <div v-else class="flex items-center gap-3 bg-green-500/10 border border-green-500/20 p-4 rounded-xl">
             <div class="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-400">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
             </div>
             <div>
               <p class="text-green-400 font-bold">ชำระเงินเรียบร้อยแล้ว</p>
               <p class="text-xs text-gray-400">สลิปได้รับการยืนยันแล้ว</p>
             </div>
          </div>
          
        </div>
      </div>

      <!-- Right Column: Products & Summary -->
      <div class="lg:col-span-2 space-y-6">
        
        <div class="glass-panel rounded-2xl overflow-hidden border-white/5">
          <div class="p-5 border-b border-white/5 bg-surface-darker/50 flex justify-between items-center">
            <h3 class="font-bold">รายการสินค้า ({{ order.items.length }} รายการ)</h3>
            <NuxtLink v-if="order.status === 'paid'" :to="`/backoffice/pack/${order.id}`" class="text-sm text-blue-400 hover:text-white bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-500/20 transition-colors">
              ไปหน้าแพ็คสินค้า
            </NuxtLink>
          </div>
          
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm whitespace-nowrap">
              <thead class="text-[10px] uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
                <tr>
                  <th class="px-5 py-3 font-medium">สินค้า</th>
                  <th class="px-5 py-3 font-medium text-center">จำนวน</th>
                  <th class="px-5 py-3 font-medium text-right">ราคาต่อหน่วย</th>
                  <th class="px-5 py-3 font-medium text-right">ราคารวม</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5">
                <tr v-for="item in order.items" :key="item.id" class="hover:bg-white/5 transition-colors">
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-lg bg-surface-darker flex items-center justify-center shrink-0 text-xs text-gray-500">IMG</div>
                      <div>
                        <p class="font-bold text-white text-xs">{{ item.productName }}</p>
                        <p class="text-[10px] text-gray-500">SKU: {{ item.productSku }}</p>
                      </div>
                    </div>
                  </td>
                  <td class="px-5 py-4 text-center font-bold">{{ item.qty }}</td>
                  <td class="px-5 py-4 text-right">฿{{ item.unitPrice.toLocaleString() }}</td>
                  <td class="px-5 py-4 text-right font-bold text-white">฿{{ (item.unitPrice * item.qty).toLocaleString() }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Order Summary -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="hidden md:block"></div>
          <!-- Final Summary -->
          <div class="glass-panel p-6 rounded-2xl border-white/5">
            <h3 class="font-bold border-b border-white/5 pb-2 mb-4">สรุปยอดชำระ</h3>
            <div class="space-y-3">
              <div class="flex justify-between text-sm">
                <span class="text-gray-400">ยอดรวมสินค้า</span>
                <span class="font-medium text-white">฿{{ order.totalAmount.toLocaleString() }}</span>
              </div>
              <div class="flex justify-between text-sm items-center">
                <span class="text-gray-400">ส่วนลด</span>
                <span class="font-medium text-red-400">-฿{{ order.discount.toLocaleString() }}</span>
              </div>
              <div class="flex justify-between text-sm">
                <span class="text-gray-400">ค่าจัดส่ง ({{ order.courier.toUpperCase() }})</span>
                <span class="font-medium text-white">฿{{ order.shippingCost.toLocaleString() }}</span>
              </div>
              <div class="pt-3 mt-3 border-t border-white/10 flex justify-between items-center">
                <span class="font-bold text-gray-300">ยอดสุทธิ</span>
                <span class="font-black text-white text-2xl">฿{{ (order.totalAmount + order.shippingCost - order.discount).toLocaleString() }}</span>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { orderService } from '~/services/orderService'

definePageMeta({
  layout: 'admin'
})

const route = useRoute()
const router = useRouter()
const order = ref(null)
const isLoading = ref(true)
const isUpdating = ref(false)

const fetchOrder = async () => {
  try {
    const res = await orderService.getById(route.params.id)
    if (res.success) {
      order.value = res.data
    } else {
      router.push('/backoffice/orders')
    }
  } catch (error) {
    console.error('Failed to fetch order:', error)
    alert('ไม่สามารถดึงข้อมูลออเดอร์ได้')
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchOrder()
})

const handleUpdateStatus = async (newStatus) => {
  const confirmMsg = newStatus === 'paid' 
    ? 'ยืนยันว่าลูกค้าโอนเงินแล้วใช่หรือไม่?' 
    : 'ยืนยันการยกเลิกบิลนี้ใช่หรือไม่?';

  if (!confirm(confirmMsg)) return;

  try {
    isUpdating.value = true;
    const res = await orderService.updateStatus(order.value.id, newStatus);
    if (res.success) {
      order.value = res.data;
      alert('อัปเดตสถานะเรียบร้อยแล้ว');
    }
  } catch(error) {
    console.error(error);
    alert('เกิดข้อผิดพลาดในการอัปเดตสถานะ');
  } finally {
    isUpdating.value = false;
  }
}

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('th-TH', { 
    year: 'numeric', month: 'long', day: 'numeric', 
    hour: '2-digit', minute: '2-digit' 
  })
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
    case 'pending_payment': return 'รอชำระเงิน'
    case 'paid': return 'รอแพ็ค (ชำระแล้ว)'
    case 'confirmed': return 'ยืนยันออเดอร์แล้ว'
    case 'packed': return 'แพ็คสินค้าแล้ว'
    case 'shipped': return 'จัดส่งแล้ว'
    case 'pack_failed': return 'แพ็คสินค้าไม่สำเร็จ'
    case 'cancelled': return 'ยกเลิก'
    default: return status
  }
}
</script>
