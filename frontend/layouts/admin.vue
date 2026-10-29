<template>
  <div class="min-h-screen font-sans selection:bg-accent-500 selection:text-surface-darker flex flex-col md:flex-row transition-colors duration-300"
       :class="isDark ? 'bg-surface-darker text-gray-100' : 'bg-slate-100 text-slate-800'">
    
    <!-- Sidebar -->
    <aside class="w-full md:w-64 border-y-0 border-l-0 rounded-none md:min-h-screen hidden md:flex flex-col transition-colors duration-300"
           :class="isDark ? 'bg-surface-glass backdrop-blur-md border border-white/10' : 'bg-white/90 backdrop-blur-md border-r border-black/5 shadow-sm'">
      
      <!-- Logo -->
      <div class="p-6 border-b" :class="isDark ? 'border-white/5' : 'border-black/5'">
        <h1 class="text-xl font-bold tracking-tight">Super<span class="text-accent-400">Backoffice</span></h1>
        <p class="text-xs mt-1" :class="isDark ? 'text-gray-400' : 'text-slate-500'">{{ t('common.welcome') }}</p>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 px-4 py-4 space-y-1">
        <NuxtLink to="/backoffice" 
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all font-medium text-sm"
          :class="isActive('/backoffice') && route.path === '/backoffice' ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
          {{ t('nav.dashboard') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/orders"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/orders') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
          {{ t('nav.orders') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/products"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/products') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
          {{ t('nav.products') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/stock"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/stock') && !isActive('/backoffice/stock_import') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          {{ t('nav.stock') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/pack"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/pack') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
          {{ t('nav.pack') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/pos"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/pos') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
          {{ t('nav.pos') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/customers"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/customers') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
          {{ t('nav.customers') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/expenses"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/expenses') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
          {{ t('nav.expenses') }}
        </NuxtLink>

        <NuxtLink to="/backoffice/logs"
          class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm"
          :class="isActive('/backoffice/logs') ? activeClass : inactiveClass">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          {{ t('nav.logs') }}
        </NuxtLink>

        <!-- Reports Accordion -->
        <div class="space-y-1">
          <button @click="isReportsOpen = !isReportsOpen"
            class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-sm"
            :class="isActive('/backoffice/reports') ? activeClass : inactiveClass">
            <div class="flex items-center gap-3">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
              {{ t('nav.reports') }}
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 transition-transform duration-200" :class="{ 'rotate-180': isReportsOpen }" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
          </button>
          
          <div v-show="isReportsOpen" class="pl-9 pr-2 py-1 space-y-1">
            <NuxtLink to="/backoffice/reports/sales" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/sales') ? activeClass : inactiveClass">{{ t('nav.reports_sales') }}</NuxtLink>
            <NuxtLink to="/backoffice/reports/stock" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/stock') ? activeClass : inactiveClass">{{ t('nav.reports_stock') }}</NuxtLink>
            <NuxtLink to="/backoffice/reports/expenses" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/expenses') ? activeClass : inactiveClass">{{ t('nav.reports_expenses') }}</NuxtLink>
            <NuxtLink to="/backoffice/reports/profit-loss" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/profit-loss') ? activeClass : inactiveClass">{{ t('nav.reports_profit_loss') }}</NuxtLink>
            <NuxtLink to="/backoffice/reports/top-products" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/top-products') ? activeClass : inactiveClass">{{ t('nav.reports_top_products') }}</NuxtLink>
            <NuxtLink to="/backoffice/reports/customers" class="block px-3 py-2 rounded-lg text-xs transition-colors" :class="isActive('/backoffice/reports/customers') ? activeClass : inactiveClass">{{ t('nav.reports_customers') }}</NuxtLink>
          </div>
        </div>
      </nav>

      <!-- Sidebar Footer -->
      <div class="p-4 border-t" :class="isDark ? 'border-white/5' : 'border-black/5'">
        <p class="text-[10px] text-center" :class="isDark ? 'text-gray-600' : 'text-slate-400'">
          Super Ecommerce © 2025
        </p>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Top Navbar -->
      <header class="sticky top-0 z-40 px-6 py-3 flex items-center justify-between transition-colors duration-300"
              :class="isDark ? 'bg-surface-glass backdrop-blur-md border-b border-white/5 shadow-lg' : 'bg-white/85 backdrop-blur-md border-b border-black/5 shadow-sm'">
        
        <!-- Search -->
        <div class="flex-1 max-w-sm">
          <div class="relative group">
            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg class="h-4 w-4 transition-colors" :class="isDark ? 'text-gray-500 group-focus-within:text-accent-400' : 'text-slate-400 group-focus-within:text-accent-500'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd" /></svg>
            </div>
            <input type="text" class="block w-full pl-9 pr-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-accent-500 transition-all"
                   :class="isDark ? 'bg-surface-dark/50 border-white/10 text-gray-300 placeholder-gray-500 focus:bg-surface-dark focus:border-accent-500' : 'bg-slate-50 border-black/10 text-slate-700 placeholder-slate-400 focus:bg-white focus:border-accent-500'"
                   :placeholder="t('common.search')">
          </div>
        </div>

        <!-- Right Controls -->
        <div class="ml-4 flex items-center gap-2">
          
          <!-- Language Switcher -->
          <div class="relative" ref="langDropdownRef">
            <button @click="showLangDropdown = !showLangDropdown"
                    class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    :class="isDark ? 'bg-surface-dark border border-white/10 text-gray-300 hover:text-white hover:border-white/20' : 'bg-slate-100 border border-black/10 text-slate-600 hover:text-slate-800 hover:bg-slate-200'">
              <span>{{ localeLabel[locale] }}</span>
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 transition-transform" :class="showLangDropdown ? 'rotate-180' : ''" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7" /></svg>
            </button>
            
            <!-- Language Dropdown -->
            <Transition enter-active-class="transition ease-out duration-150" enter-from-class="opacity-0 translate-y-1 scale-95" enter-to-class="opacity-100 translate-y-0 scale-100" leave-active-class="transition ease-in duration-100" leave-from-class="opacity-100" leave-to-class="opacity-0 scale-95">
              <div v-if="showLangDropdown"
                   class="absolute right-0 top-full mt-1 w-40 rounded-xl overflow-hidden z-50 shadow-2xl"
                   :class="isDark ? 'bg-surface-darker border border-white/10' : 'bg-white border border-black/8'">
                <button v-for="loc in availableLocales" :key="loc"
                        @click="selectLocale(loc)"
                        class="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-left transition-colors"
                        :class="locale === loc
                          ? 'bg-accent-500/20 text-accent-400 font-bold'
                          : isDark ? 'text-gray-300 hover:bg-white/5 hover:text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'">
                  {{ localeLabel[loc] }}
                  <svg v-if="locale === loc" xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 ml-auto text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" /></svg>
                </button>
              </div>
            </Transition>
          </div>

          <!-- Dark/Light Mode Toggle -->
          <button @click="toggleMode"
                  class="relative w-12 h-6 rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:ring-offset-1"
                  :class="isDark ? 'bg-accent-600 focus:ring-offset-surface-darker' : 'bg-slate-200 focus:ring-offset-white'"
                  :title="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'">
            <!-- Toggle Thumb -->
            <span class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full shadow-md transition-all duration-300 flex items-center justify-center text-[9px]"
                  :class="isDark ? 'translate-x-6 bg-surface-darker text-yellow-400' : 'translate-x-0 bg-white text-slate-600'">
              {{ isDark ? '🌙' : '☀️' }}
            </span>
          </button>

          <!-- Notification Bell -->
          <button class="p-1.5 rounded-lg transition-colors relative"
                  :class="isDark ? 'text-gray-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            <span class="absolute top-1 right-1 w-2 h-2 bg-accent-500 rounded-full"></span>
          </button>

          <!-- Avatar -->
          <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-accent-500 to-blue-500 flex items-center justify-center text-xs font-bold text-white shadow-md cursor-pointer">
            A
          </div>
        </div>
      </header>

      <!-- Page Content -->
      <main class="flex-1 p-6 overflow-y-auto">
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const route = useRoute()
const { t, locale, setLocale, localeLabel, availableLocales } = useI18n()
const { isDark, toggle: toggleMode } = useColorMode()

// Active nav helper
const isActive = (path) => route.path.startsWith(path)

const activeClass = computed(() =>
  isDark.value
    ? 'bg-accent-500/10 text-accent-400 border border-accent-500/30 font-medium'
    : 'bg-accent-500/10 text-accent-600 border border-accent-500/20 font-medium'
)

const inactiveClass = computed(() =>
  isDark.value
    ? 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-transparent'
)

// Language dropdown
const showLangDropdown = ref(false)
const langDropdownRef = ref(null)

const isReportsOpen = ref(route.path.startsWith('/backoffice/reports'))

const selectLocale = (loc) => {
  setLocale(loc)
  showLangDropdown.value = false
}

const handleClickOutside = (e) => {
  if (langDropdownRef.value && !langDropdownRef.value.contains(e.target)) {
    showLangDropdown.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', handleClickOutside))
</script>
