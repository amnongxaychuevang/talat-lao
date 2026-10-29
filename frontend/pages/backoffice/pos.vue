<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          {{ t('pos.title') }} 
          <span class="bg-accent-500/20 text-accent-400 text-xs px-2 py-0.5 rounded border border-accent-500/30">{{ t('pos.mode') }}</span>
        </h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('pos.description') }}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Left: Customer Select & Cart -->
      <div class="lg:col-span-1 space-y-6">
        
        <!-- Customer Selection -->
        <div class="glass-panel p-6 rounded-3xl border-white/5 space-y-4">
          <h3 class="font-bold flex items-center gap-2 text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
            {{ t('pos.selectCustomer') }}
          </h3>
          
          <div v-if="!selectedCustomer" class="relative">
            <input type="text" v-model="customerSearch" @focus="showCustomerDropdown = true" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500 text-sm" :placeholder="t('pos.searchCustomerPlaceholder')">
            <div v-if="showCustomerDropdown && filteredCustomers.length > 0" class="absolute top-full left-0 right-0 mt-1 bg-surface-darker border border-white/10 rounded-xl shadow-2xl p-2 z-10 max-h-60 overflow-y-auto">
               <div v-for="c in filteredCustomers" :key="c.id" @click="selectCustomer(c)" class="p-2 hover:bg-white/5 rounded-lg cursor-pointer transition-colors">
                 <p class="text-sm text-white font-bold">{{ c.username }}</p>
                 <p class="text-[10px] text-gray-400">{{ c.phone || t('pos.noPhone') }} | {{ t('pos.totalSpent') }} ฿{{ c.totalSpent.toLocaleString() }}</p>
               </div>
            </div>
          </div>

          <!-- Selected Customer Card -->
          <div v-else class="bg-surface-dark border border-accent-500/20 rounded-xl p-4 relative">
            <button @click="clearCustomer" class="absolute top-2 right-2 text-gray-500 hover:text-white">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <div class="flex gap-3">
              <div class="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-white font-bold">
                {{ selectedCustomer.username.charAt(0).toUpperCase() }}
              </div>
              <div>
                <p class="font-bold text-white text-sm">{{ selectedCustomer.username }}</p>
                <p class="text-xs text-gray-400">{{ selectedCustomer.phone || '-' }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- POS Cart -->
        <div class="glass-panel p-6 rounded-3xl border-white/5 flex flex-col h-[500px]">
          <h3 class="font-bold flex items-center justify-between mb-4 pb-4 border-b border-white/5 text-white">
            <span>{{ t('pos.cart') }}</span>
            <span class="text-xs bg-surface-dark px-2 py-1 rounded text-gray-400">{{ cart.length }} {{ t('expenses.items') }}</span>
          </h3>
          
          <div class="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-hide">
            <div v-if="cart.length === 0" class="text-center text-gray-500 text-sm py-10">
              {{ t('pos.emptyCart') }}
            </div>

            <div v-for="item in cart" :key="item.product.id" class="flex gap-3 items-start">
              <div class="w-12 h-12 rounded-lg bg-surface-darker shrink-0 border border-white/5 flex items-center justify-center text-[8px] text-gray-600">IMG</div>
              <div class="flex-1">
                <p class="text-xs font-bold text-white line-clamp-1">{{ item.product.name }}</p>
                <div class="flex items-center justify-between mt-1">
                  <p class="text-[10px] text-gray-300 font-bold">฿{{ Number(item.product.standardPrice).toLocaleString() }}</p>
                  <div class="flex items-center gap-2 bg-surface-dark rounded-lg p-0.5">
                    <button @click="decreaseQty(item)" class="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-white">-</button>
                    <span class="text-xs text-white font-bold w-4 text-center">{{ item.qty }}</span>
                    <button @click="increaseQty(item)" class="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-white">+</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Checkout Summary -->
          <div class="pt-4 border-t border-white/5 mt-4 space-y-3">
             <div class="flex justify-between text-xs">
                <span class="text-gray-400">{{ t('pos.subtotal') }}</span>
                <span class="text-white">฿{{ cartTotal.toLocaleString() }}</span>
             </div>
             <div class="flex justify-between text-xs items-center">
                <span class="text-gray-400">{{ t('pos.discount') }}</span>
                <input type="number" v-model="discount" min="0" class="w-20 bg-surface-dark border border-white/10 rounded px-2 py-1 text-right text-red-400 focus:outline-none focus:border-accent-500">
             </div>
             <div class="flex justify-between items-center pt-2">
                <span class="font-bold text-white">{{ t('pos.netTotal') }}</span>
                <span class="font-black text-accent-400 text-2xl">฿{{ finalTotal.toLocaleString() }}</span>
             </div>
             <button @click="checkout" :disabled="cart.length === 0 || isSubmitting" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold py-3 rounded-xl transition-all shadow-lg mt-2 disabled:opacity-50">
               {{ isSubmitting ? t('common.saving') : t('pos.checkout') }}
             </button>
          </div>
        </div>
      </div>

      <!-- Right: Products Catalog -->
      <div class="lg:col-span-2 glass-panel p-6 rounded-3xl border-white/5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h3 class="font-bold text-lg text-white">{{ t('pos.productList') }}</h3>
          <div class="relative w-full sm:w-64">
            <input type="text" v-model="productSearch" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-accent-500 pl-10" :placeholder="t('pos.searchProductPlaceholder')">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>

        <div v-if="isLoadingProducts" class="text-center text-gray-400 py-10">{{ t('common.loading') }}</div>
        
        <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <div v-for="product in filteredProducts" :key="product.id" 
               @click="addToCart(product)"
               class="bg-surface-dark rounded-2xl p-3 border border-white/5 transition-colors group"
               :class="product.stockQty > 0 ? 'hover:border-white/10 cursor-pointer' : 'opacity-50 cursor-not-allowed'">
            
            <div class="aspect-square bg-surface-darker rounded-xl mb-3 relative overflow-hidden flex items-center justify-center text-[10px] text-gray-600">
              <span v-if="product.stockQty === 0" class="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                <span class="bg-red-500/80 text-white text-[10px] font-bold px-2 py-1 rounded rotate-[-15deg] backdrop-blur-sm border border-red-500/50">{{ t('pos.outOfStock') }}</span>
              </span>
              <div v-else class="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                 <span class="bg-accent-500 text-surface-darker text-xs font-bold px-3 py-1.5 rounded-lg">{{ t('pos.add') }}</span>
              </div>
              IMG
            </div>
            <p class="text-xs font-bold text-white line-clamp-2 leading-tight">{{ product.name }}</p>
            <p class="text-[10px] text-gray-500 mt-1">{{ product.sku }}</p>
            <div class="flex items-end justify-between mt-2">
              <div>
                <p class="text-sm font-black text-white">฿{{ Number(product.standardPrice).toLocaleString() }}</p>
              </div>
              <p class="text-[10px]" :class="product.stockQty > 0 ? 'text-green-400' : 'text-red-400'">{{ t('pos.stock') }} {{ product.stockQty }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useProducts } from '~/viewmodels/useProducts'
import { customerService } from '~/services/customerService'
import { orderService } from '~/services/orderService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

// Products
const { products, isLoading: isLoadingProducts, fetchProducts } = useProducts()
const productSearch = ref('')

const filteredProducts = computed(() => {
  if (!productSearch.value) return products.value
  const q = productSearch.value.toLowerCase()
  return products.value.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
})

// Customers
const customers = ref([])
const customerSearch = ref('')
const showCustomerDropdown = ref(false)
const selectedCustomer = ref(null)

const fetchCustomers = async () => {
  try {
    const res = await customerService.getAll()
    if (res.success) {
      customers.value = res.data
    }
  } catch(e) {
    console.error(e)
  }
}

const filteredCustomers = computed(() => {
  if (!customerSearch.value) return customers.value.slice(0, 5) // Show top 5 initially
  const q = customerSearch.value.toLowerCase()
  return customers.value.filter(c => c.username.toLowerCase().includes(q) || (c.phone && c.phone.includes(q)))
})

const selectCustomer = (c) => {
  selectedCustomer.value = c
  showCustomerDropdown.value = false
  customerSearch.value = ''
}

const clearCustomer = () => {
  selectedCustomer.value = null
}

// Cart
const cart = ref([])
const discount = ref(0)
const isSubmitting = ref(false)

const addToCart = (product) => {
  if (product.stockQty <= 0) return
  
  const existing = cart.value.find(i => i.product.id === product.id)
  if (existing) {
    if (existing.qty < product.stockQty) {
      existing.qty++
    } else {
      alert('จำนวนสินค้าถึงขีดจำกัดของสต็อกแล้ว')
    }
  } else {
    cart.value.push({ product, qty: 1 })
  }
}

const increaseQty = (item) => {
  if (item.qty < item.product.stockQty) {
    item.qty++
  }
}

const decreaseQty = (item) => {
  if (item.qty > 1) {
    item.qty--
  } else {
    cart.value = cart.value.filter(i => i.product.id !== item.product.id)
  }
}

const cartTotal = computed(() => {
  return cart.value.reduce((sum, item) => sum + (Number(item.product.standardPrice) * item.qty), 0)
})

const finalTotal = computed(() => {
  const total = cartTotal.value - discount.value
  return total > 0 ? total : 0
})

const checkout = async () => {
  if (cart.value.length === 0) return
  
  try {
    isSubmitting.value = true
    const payload = {
      customerId: selectedCustomer.value ? selectedCustomer.value.id : undefined,
      discount: discount.value,
      note: 'POS Walk-in',
      items: cart.value.map(i => ({
        productId: i.product.id,
        qty: i.qty
      }))
    }
    
    const res = await orderService.createPOS(payload)
    if (res.success) {
      alert('สร้างบิลสำเร็จ! (Order No: ' + res.data.orderNo + ')')
      cart.value = []
      discount.value = 0
      clearCustomer()
      // Refresh products to get updated stock
      await fetchProducts()
    }
  } catch(e) {
    console.error(e)
    alert('เกิดข้อผิดพลาดในการสร้างบิล')
  } finally {
    isSubmitting.value = false
  }
}

// Global click handler to close customer dropdown
onMounted(() => {
  fetchProducts()
  fetchCustomers()
  
  document.addEventListener('click', (e) => {
    if (showCustomerDropdown.value && !e.target.closest('.relative')) {
      showCustomerDropdown.value = false
    }
  })
})
</script>
