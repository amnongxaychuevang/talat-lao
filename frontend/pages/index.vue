<template>
  <div class="animate-fade-in-up pb-24">
    <!-- Categories List (Horizontal Scroll) -->
    <div class="mb-8 overflow-x-auto hide-scrollbar">
      <div class="flex gap-3 pb-2 w-max">
        <button class="bg-white text-black font-bold px-5 py-2.5 rounded-full whitespace-nowrap shadow-lg">ทั้งหมด</button>
      </div>
    </div>

    <!-- Product Grid -->
    <div v-if="isLoading" class="text-center text-gray-400 py-12">
      กำลังโหลดสินค้า...
    </div>
    <div v-else-if="products.length === 0" class="text-center text-gray-400 py-12">
      ยังไม่มีสินค้าในระบบ
    </div>
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      
      <!-- Real Product Card -->
      <div v-for="product in products" :key="product.id" class="glass-panel overflow-hidden group flex flex-col hover:border-accent-500/50 transition-all duration-300">
        <div class="aspect-[4/5] bg-white relative overflow-hidden flex justify-center items-center">
          <!-- Placeholder Product Image -->
          <svg xmlns="http://www.w3.org/2000/svg" class="h-24 w-24 text-gray-200 group-hover:scale-110 transition-transform duration-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        </div>
        
        <div class="p-5 flex-1 flex flex-col">
          <p class="text-xs text-gray-400 uppercase tracking-widest font-semibold mb-1">{{ product.category || 'สินค้า' }}</p>
          <h3 class="text-lg font-bold mb-1 leading-tight group-hover:text-accent-400 transition-colors">{{ product.name }}</h3>
          <p class="text-xs text-gray-500 mb-4 line-clamp-2">สี: {{ product.color || '-' }} | ขนาด: {{ product.size || '-' }}</p>
          
          <div class="mt-auto pt-4 border-t border-white/5 flex items-end justify-between">
            <div>
              <p class="text-[10px] text-gray-400">ราคาปกติ</p>
              <p class="text-2xl font-black text-white">฿{{ Number(product.standardPrice).toLocaleString() }}</p>
            </div>
            
            <button v-if="product.stockQty > 0" @click="openQuantityModal(product)" class="w-10 h-10 rounded-full bg-surface-dark border border-white/10 hover:border-accent-500 hover:bg-accent-500 hover:text-surface-darker flex items-center justify-center transition-all shadow-lg">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <span v-else class="text-xs text-red-400 font-bold">สินค้าหมด</span>
          </div>
        </div>
      </div>

    </div>

    <!-- Add to Cart Modal (Input Quantity) -->
    <div v-if="isModalOpen" class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in-up">
      <div class="bg-surface-darker border border-white/10 rounded-3xl w-full max-w-sm p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <div class="flex justify-between items-start mb-4">
          <h3 class="text-lg font-bold text-white">ระบุจำนวนสินค้า</h3>
          <button @click="isModalOpen = false" class="text-gray-400 hover:text-white bg-surface-dark p-2 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <p class="text-accent-400 font-medium mb-1">{{ selectedProduct?.name }}</p>
        <p class="text-sm text-gray-400 mb-6">ราคาชิ้นละ ฿{{ Number(selectedProduct?.standardPrice).toLocaleString() }}</p>
        
        <div class="mb-6">
          <label class="block text-xs text-gray-400 mb-2 font-medium">จำนวน (ชิ้น)</label>
          <div class="relative">
            <input type="number" v-model="quantity" min="1" :max="selectedProduct?.stockQty" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-bold text-center focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500">
            <div class="absolute inset-y-0 right-0 flex items-center pr-2">
               <button @click="incrementQty" class="w-8 h-8 rounded-lg bg-surface-darker hover:bg-white/10 flex items-center justify-center text-gray-300">
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
               </button>
            </div>
            <div class="absolute inset-y-0 left-0 flex items-center pl-2">
               <button @click="decrementQty" class="w-8 h-8 rounded-lg bg-surface-darker hover:bg-white/10 flex items-center justify-center text-gray-300">
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" /></svg>
               </button>
            </div>
          </div>
        </div>
        
        <div class="flex items-center justify-between mb-6 p-4 rounded-xl bg-surface-dark border border-white/5">
          <span class="text-sm text-gray-400">ราคารวม</span>
          <span class="text-xl font-black text-white">฿{{ (Number(selectedProduct?.standardPrice) * quantity).toLocaleString() }}</span>
        </div>
        
        <button @click="confirmAddToCart" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(20,184,166,0.3)] transition-all">
          ยืนยันเพิ่มลงตะกร้า
        </button>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useProducts } from '~/viewmodels/useProducts'
import { useCart } from '~/viewmodels/useCart'

definePageMeta({
  layout: 'customer'
})

const { products, isLoading, fetchProducts } = useProducts()
const { addToCart } = useCart()

const isModalOpen = ref(false)
const selectedProduct = ref(null)
const quantity = ref(1)

onMounted(() => {
  fetchProducts()
})

const openQuantityModal = (product) => {
  selectedProduct.value = product
  quantity.value = 1
  isModalOpen.value = true
}

const incrementQty = () => {
  if (quantity.value < selectedProduct.value.stockQty) {
    quantity.value++
  }
}

const decrementQty = () => {
  if (quantity.value > 1) {
    quantity.value--
  }
}

const confirmAddToCart = () => {
  addToCart(selectedProduct.value, quantity.value)
  alert(`เพิ่ม ${selectedProduct.value.name} จำนวน ${quantity.value} ชิ้นลงในตะกร้าแล้ว!`)
  isModalOpen.value = false
}
</script>

<style>
.hide-scrollbar::-webkit-scrollbar {
  display: none;
}
.hide-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-in-up {
  animation: fadeInUp 0.4s ease-out forwards;
}
</style>
