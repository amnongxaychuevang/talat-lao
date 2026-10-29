<template>
  <div class="max-w-4xl mx-auto space-y-6 animate-fade-in-up pb-12 pt-6">
    <div class="flex items-center gap-4 mb-6">
      <NuxtLink to="/" class="w-10 h-10 rounded-full bg-surface-dark hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      </NuxtLink>
      <h2 class="text-2xl font-black text-white tracking-tight">ขั้นตอนการชำระเงิน (Checkout)</h2>
    </div>

    <div v-if="cartItems.length === 0" class="text-center py-20 bg-surface-dark/50 rounded-3xl border border-white/5">
      <p class="text-gray-400 mb-4">ไม่มีสินค้าในตะกร้า</p>
      <NuxtLink to="/" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-6 py-3 rounded-xl transition-all shadow-lg inline-block">
        เลือกซื้อสินค้าต่อ
      </NuxtLink>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Left: Form -->
      <div class="space-y-6">
        
        <!-- Address Section -->
        <div class="glass-panel p-6 rounded-3xl border-white/5">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-bold text-lg flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-accent-500/20 text-accent-400 flex items-center justify-center text-xs">1</span>
              ที่อยู่จัดส่ง
            </h3>
          </div>
          
          <div class="bg-surface-dark/50 border border-white/5 rounded-xl p-4">
            <p class="font-bold text-white mb-2">{{ currentUser?.username || 'กรุณาเข้าสู่ระบบ' }}</p>
            <textarea v-model="shippingAddress" rows="3" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-500" placeholder="กรอกที่อยู่สำหรับจัดส่งแบบเต็ม (บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์)"></textarea>
          </div>
        </div>

        <!-- Shipping Courier Section -->
        <div class="glass-panel p-6 rounded-3xl border-white/5">
          <h3 class="font-bold text-lg flex items-center gap-2 mb-4">
            <span class="w-6 h-6 rounded-full bg-accent-500/20 text-accent-400 flex items-center justify-center text-xs">2</span>
            เลือกขนส่ง
          </h3>
          <div class="grid grid-cols-3 gap-3">
            <button @click="selectedCourier = 'jt'" :class="['p-3 rounded-xl border text-center transition-all', selectedCourier === 'jt' ? 'border-accent-500 bg-accent-500/10' : 'border-white/10 hover:border-white/30 bg-surface-dark']">
              <p class="font-bold text-white">J&T</p>
              <p class="text-xs text-gray-400">฿35</p>
            </button>
            <button @click="selectedCourier = 'flash'" :class="['p-3 rounded-xl border text-center transition-all', selectedCourier === 'flash' ? 'border-accent-500 bg-accent-500/10' : 'border-white/10 hover:border-white/30 bg-surface-dark']">
              <p class="font-bold text-white">Flash</p>
              <p class="text-xs text-gray-400">฿40</p>
            </button>
            <button @click="selectedCourier = 'kerry'" :class="['p-3 rounded-xl border text-center transition-all', selectedCourier === 'kerry' ? 'border-accent-500 bg-accent-500/10' : 'border-white/10 hover:border-white/30 bg-surface-dark']">
              <p class="font-bold text-white">Kerry</p>
              <p class="text-xs text-gray-400">฿50</p>
            </button>
          </div>
        </div>

        <!-- Note Section -->
        <div class="glass-panel p-6 rounded-3xl border-white/5">
          <h3 class="font-bold text-lg flex items-center gap-2 mb-4">
            <span class="w-6 h-6 rounded-full bg-accent-500/20 text-accent-400 flex items-center justify-center text-xs">3</span>
            หมายเหตุ (ถึงร้านค้า)
          </h3>
          <div class="bg-surface-dark/50 border border-white/5 rounded-xl p-4">
            <input type="text" v-model="note" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-500" placeholder="เช่น ฝากไว้ที่ป้อมยาม...">
          </div>
        </div>
      </div>

      <!-- Right: Summary -->
      <div class="space-y-6">
        <div class="glass-panel p-6 rounded-3xl border-white/5 sticky top-24">
          <h3 class="font-bold text-lg mb-4">สรุปคำสั่งซื้อ</h3>
          
          <div class="space-y-4 mb-6 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
            <div v-for="item in cartItems" :key="item.productId" class="flex justify-between text-sm group">
              <div class="flex-1">
                <p class="text-white">{{ item.name }}</p>
                <div class="flex items-center gap-2 mt-1">
                  <span class="text-gray-400">฿{{ item.price }}</span>
                  <span class="text-gray-500">x</span>
                  <input type="number" :value="item.qty" @change="(e) => updateQty(item.productId, Number(e.target.value))" min="0" :max="item.stockQty" class="w-12 bg-surface-dark border border-white/10 rounded px-1 text-center text-white focus:outline-none focus:border-accent-500 text-xs py-1">
                  <button @click="removeFromCart(item.productId)" class="text-red-400 opacity-0 group-hover:opacity-100 transition-opacity ml-2 hover:text-red-300">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
              <span class="text-white font-bold">฿{{ (item.price * item.qty).toLocaleString() }}</span>
            </div>
          </div>

          <div class="space-y-3 border-t border-white/5 pt-4">
            <div class="flex justify-between text-sm">
              <span class="text-gray-400">ยอดรวมสินค้า ({{ totalItems }} ชิ้น)</span>
              <span class="text-white">฿{{ cartTotalAmount.toLocaleString() }}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-400">ค่าจัดส่ง ({{ selectedCourier.toUpperCase() }})</span>
              <span class="text-white">฿{{ shippingFee }}.00</span>
            </div>
            <div class="flex justify-between items-end pt-4 border-t border-white/5">
              <span class="font-bold text-gray-300">ยอดชำระสุทธิ</span>
              <span class="font-black text-accent-400 text-3xl">฿{{ (cartTotalAmount + shippingFee).toLocaleString() }}</span>
            </div>
          </div>

          <button @click="handleSubmitOrder" :disabled="isSubmitting" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(20,184,166,0.3)] transition-all mt-8 disabled:opacity-50 disabled:cursor-not-allowed">
            {{ isSubmitting ? 'กำลังดำเนินการ...' : 'ยืนยันการสั่งซื้อ' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCart } from '~/viewmodels/useCart'
import { useAuth } from '~/viewmodels/useAuth'
import { orderService } from '~/services/orderService'

definePageMeta({
  layout: 'customer'
})

const router = useRouter()
const { cartItems, totalItems, cartTotalAmount, updateQty, removeFromCart, clearCart } = useCart()
const { currentUser, isAuthenticated } = useAuth()

const shippingAddress = ref(currentUser.value?.address || '')
const selectedCourier = ref('jt')
const note = ref('')
const isSubmitting = ref(false)

const shippingFee = computed(() => {
  if (selectedCourier.value === 'jt') return 35
  if (selectedCourier.value === 'flash') return 40
  if (selectedCourier.value === 'kerry') return 50
  return 0
})

onMounted(() => {
  if (!isAuthenticated.value) {
    alert('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อ')
    router.push('/login')
  } else {
    // try to load address if not loaded
    if (!shippingAddress.value) {
      shippingAddress.value = currentUser.value?.address || ''
    }
  }
})

const handleSubmitOrder = async () => {
  if (!shippingAddress.value.trim()) {
    alert('กรุณากรอกที่อยู่จัดส่ง')
    return
  }

  try {
    isSubmitting.value = true
    const itemsDto = cartItems.value.map(item => ({
      productId: item.productId,
      qty: item.qty
    }))

    const result = await orderService.create({
      shippingAddress: shippingAddress.value,
      courier: selectedCourier.value,
      note: note.value,
      items: itemsDto
    })

    if (result.success) {
      alert(`สั่งซื้อสำเร็จ! รหัสคำสั่งซื้อของคุณคือ ${result.data.orderNo}`)
      clearCart()
      router.push('/orders') // Assuming we will build /orders next
    }
  } catch (error) {
    console.error(error)
    alert('เกิดข้อผิดพลาด: ' + (error.data?.message || error.message))
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.1);
  border-radius: 10px;
}
/* Hide default number input arrows */
input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
input[type="number"] {
  -moz-appearance: textfield;
}
</style>
