<template>
  <div class="min-h-screen bg-surface-darker text-gray-100 font-sans selection:bg-accent-500 selection:text-surface-darker flex flex-col">
    <!-- Navbar / Header -->
    <nav class="sticky top-0 z-50 glass-panel border-x-0 border-t-0 rounded-none px-4 py-3 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <!-- Back to Home -->
        <NuxtLink to="/" class="flex items-center gap-2 text-gray-300 hover:text-white transition-colors group">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
          <span class="font-medium hidden sm:inline">หน้าแรก</span>
        </NuxtLink>
      </div>
      
      <!-- Search Bar (Desktop) -->
        <div class="hidden md:flex flex-1 max-w-xl mx-8 relative group">
          <input type="text" class="w-full bg-surface-dark border border-white/5 rounded-2xl px-6 py-3 text-sm text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all placeholder:text-gray-500" placeholder="ค้นหาสินค้าที่ต้องการ...">
          <button class="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-accent-400 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </button>
        </div>

        <div class="flex items-center gap-4">
          <NuxtLink to="/checkout" class="flex items-center gap-3 bg-surface-dark hover:bg-white/5 border border-white/5 px-4 py-2 rounded-xl transition-all group">
            <div class="relative">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-gray-400 group-hover:text-accent-400 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              <!-- Notification Badge -->
              <span v-if="totalItems > 0" class="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{{ totalItems }}</span>
            </div>
            <div class="text-left hidden sm:block">
              <p class="text-[10px] text-gray-400 leading-tight">ตะกร้าสินค้า <span v-if="totalItems > 0">({{ totalItems }} ชิ้น)</span></p>
              <p class="text-sm font-bold text-white leading-tight">฿{{ cartTotalAmount.toLocaleString() }}</p>
            </div>
          </NuxtLink>

          <!-- User Menu -->
          <div class="relative group cursor-pointer">
            <div class="w-10 h-10 rounded-full bg-accent-500/20 text-accent-400 border border-accent-500/30 flex items-center justify-center font-bold uppercase">
              {{ isAuthenticated ? currentUser?.username?.charAt(0) ?? 'U' : 'G' }}
            </div>
            <!-- Dropdown -->
            <div class="absolute right-0 top-full mt-2 w-48 bg-surface-darker border border-white/10 rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 overflow-hidden">
              <div class="p-4 border-b border-white/5">
                <p class="font-bold text-white text-sm">{{ isAuthenticated ? currentUser?.username : 'Guest User' }}</p>
                <p class="text-[10px] text-gray-400">{{ isAuthenticated ? 'เข้าสู่ระบบแล้ว' : 'ยังไม่เข้าสู่ระบบ' }}</p>
              </div>
              <div class="p-2 space-y-1">
                <NuxtLink v-if="isAuthenticated" to="/orders" class="block px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors">ประวัติการสั่งซื้อ</NuxtLink>
                <NuxtLink v-if="!isAuthenticated" to="/login" class="block px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors">เข้าสู่ระบบ</NuxtLink>
                <button v-if="isAuthenticated" @click="handleLogout" class="w-full text-left block px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-white/5 rounded-lg transition-colors">ออกจากระบบ</button>
              </div>
            </div>
          </div>
        </div>
    </nav>

    <!-- Main Content -->
    <main class="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      <slot />
    </main>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCart } from '~/viewmodels/useCart'
import { useAuth } from '~/viewmodels/useAuth'

const { totalItems, cartTotalAmount } = useCart()
const { isAuthenticated, currentUser, logout, checkAuth } = useAuth()
const router = useRouter()

onMounted(() => {
  checkAuth()
})

const handleLogout = () => {
  logout()
  router.push('/')
}
</script>
