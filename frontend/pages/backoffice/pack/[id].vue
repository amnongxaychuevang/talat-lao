<template>
  <div class="max-w-4xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-4">
        <NuxtLink to="/backoffice/orders" class="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </NuxtLink>
        <div>
          <h2 class="text-2xl font-bold">บิลแพ็คสินค้า</h2>
          <div class="flex items-center gap-2 mt-1">
            <NuxtLink to="/backoffice/orders" class="text-xs text-gray-400 hover:text-white">รายการออเดอร์</NuxtLink>
            <span class="text-xs text-gray-600">/</span>
            <span class="text-xs text-white">แพ็คสินค้า</span>
          </div>
        </div>
      </div>
      <button class="bg-surface-dark border border-white/10 hover:border-white/30 px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-lg">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
        พิมพ์ใบปะหน้า
      </button>
    </div>

    <div v-if="isLoading" class="text-center py-20 text-gray-400">
      กำลังโหลดข้อมูล...
    </div>
    <div v-else-if="!order" class="text-center py-20 text-gray-400">
      ไม่พบข้อมูลบิล
    </div>
    <template v-else>
      <!-- Order Summary Card -->
      <div class="glass-panel p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-6 border-white/5">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          </div>
          <div>
            <p class="text-xs text-gray-400 mb-1">เลขออเดอร์</p>
            <h3 class="text-2xl font-bold text-white tracking-wider">{{ order.orderNo }}</h3>
            <div class="flex items-center gap-4 mt-2 text-xs text-gray-400">
              <span class="flex items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> {{ formatDate(order.createdAt) }}</span>
            </div>
          </div>
        </div>
        
        <div class="flex flex-col gap-3 md:items-end border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6">
          <span class="bg-blue-500/10 text-blue-400 border border-blue-500/30 px-3 py-1 rounded-full text-sm font-medium inline-block w-max">
            {{ getStatusText(order.status) }}
          </span>
          <div class="md:text-right">
            <p class="text-[10px] text-gray-500 mb-0.5">ขนส่งที่ลูกค้าเลือก</p>
            <p class="text-sm font-bold uppercase text-accent-400">{{ order.courier }}</p>
          </div>
        </div>
      </div>

      <!-- Product List -->
      <div class="glass-panel rounded-2xl overflow-hidden">
        <div class="p-5 border-b border-white/5 flex items-center justify-between bg-surface-darker/50">
          <h3 class="font-bold">รายการสินค้าต้องแพ็ค ({{ order.items.length }} รายการ)</h3>
          <span class="text-xs text-gray-400">จำนวน</span>
        </div>
        
        <div class="divide-y divide-white/5">
          <div v-for="item in order.items" :key="item.id" class="p-5 flex items-center justify-between hover:bg-white/5 transition-colors">
            <div class="flex gap-4 items-center">
              <div class="w-16 h-16 rounded-xl bg-surface-darker flex items-center justify-center shrink-0 text-xs text-gray-500">
                 IMG
              </div>
              <div>
                <h4 class="font-bold text-lg leading-tight mb-1">{{ item.productName }}</h4>
                <p class="text-xs font-mono text-gray-500">รหัส: {{ item.productSku }}</p>
              </div>
            </div>
            <div class="text-center">
              <p class="text-3xl font-black text-white">{{ item.qty }}</p>
              <p class="text-[10px] text-gray-400 uppercase tracking-widest mt-1">ชิ้น</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Action Buttons Section -->
      <div class="glass-panel p-6 rounded-2xl border-white/5 space-y-6">
        <h3 class="font-bold text-sm">การจัดส่งสินค้า (Tracking Number)</h3>
        
        <div v-if="order.status === 'paid' || order.status === 'packed'" class="space-y-4">
          <div>
            <label class="block text-xs text-gray-400 mb-2">กรอกเลขพัสดุ (Tracking Number)</label>
            <input type="text" v-model="trackingNo" placeholder="เช่น TH123456789" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500" />
          </div>

          <div class="grid grid-cols-2 gap-4 pt-4">
            <button @click="handleMarkShipped" :disabled="!trackingNo || isUpdating" class="bg-surface-dark border border-green-500/50 hover:bg-green-500 hover:text-surface-darker text-green-400 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(16,185,129,0.1)] disabled:opacity-50 disabled:cursor-not-allowed">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
              {{ isUpdating ? 'กำลังบันทึก...' : 'บันทึกเลขพัสดุและจัดส่งแล้ว' }}
            </button>
            <button @click="handleUpdateStatus('pack_failed')" :disabled="isUpdating" class="bg-surface-dark border border-red-500/50 hover:bg-red-500/20 text-red-400 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(239,68,68,0.1)] disabled:opacity-50">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
              แพ็คไม่สำเร็จ (สินค้ามีปัญหา)
            </button>
          </div>
        </div>

        <div v-else-if="order.status === 'shipped'" class="bg-green-500/10 border border-green-500/20 p-4 rounded-xl flex items-center justify-between">
          <div>
            <p class="text-green-400 font-bold">จัดส่งสำเร็จแล้ว</p>
            <p class="text-sm text-gray-400 mt-1">เลขพัสดุ: <span class="font-mono text-white">{{ order.trackingNo }}</span></p>
          </div>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>

        <div v-else>
          <p class="text-red-400 font-bold">สถานะบิลปัจจุบันไม่สามารถแพ็คสินค้าได้ ({{ getStatusText(order.status) }})</p>
        </div>
        
        <p class="text-[10px] text-gray-500 mt-4">หมายเหตุ: กรุณาตรวจสอบรายการสินค้าและจำนวนให้ถูกต้องก่อนยืนยัน</p>
      </div>
    </template>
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
const trackingNo = ref('')

const fetchOrder = async () => {
  try {
    const res = await orderService.getById(route.params.id)
    if (res.success) {
      order.value = res.data
      trackingNo.value = order.value.trackingNo || ''
    } else {
      router.push('/backoffice/orders')
    }
  } catch (error) {
    console.error('Failed to fetch order:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchOrder()
})

const handleMarkShipped = async () => {
  if (!trackingNo.value) {
    alert('กรุณากรอกเลขพัสดุก่อนจัดส่ง')
    return
  }

  if (!confirm(`ยืนยันการจัดส่งด้วยเลขพัสดุ: ${trackingNo.value} ใช่หรือไม่?`)) return;

  try {
    isUpdating.value = true;
    const res = await orderService.updateStatus(order.value.id, 'shipped', trackingNo.value);
    if (res.success) {
      order.value = res.data;
      alert('บันทึกการจัดส่งเรียบร้อยแล้ว');
    }
  } catch(error) {
    console.error(error);
    alert('เกิดข้อผิดพลาดในการบันทึก');
  } finally {
    isUpdating.value = false;
  }
}

const handleUpdateStatus = async (newStatus) => {
  if (!confirm('ยืนยันการเปลี่ยนสถานะใช่หรือไม่?')) return;

  try {
    isUpdating.value = true;
    const res = await orderService.updateStatus(order.value.id, newStatus);
    if (res.success) {
      order.value = res.data;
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
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute: '2-digit' 
  })
}

const getStatusText = (status) => {
  switch(status) {
    case 'pending_payment': return 'รอชำระเงิน'
    case 'paid': return 'รอการแพ็ค (ชำระแล้ว)'
    case 'confirmed': return 'ยืนยันออเดอร์แล้ว'
    case 'packed': return 'แพ็คสินค้าแล้ว'
    case 'shipped': return 'จัดส่งแล้ว'
    case 'pack_failed': return 'แพ็คสินค้าไม่สำเร็จ'
    case 'cancelled': return 'ยกเลิก'
    default: return status
  }
}
</script>
