<template>
  <div class="min-h-screen bg-surface-darker flex items-center justify-center p-4 selection:bg-accent-500 selection:text-surface-darker">
    <div class="w-full max-w-md animate-fade-in-up">
      <!-- Logo & Header -->
      <div class="text-center mb-8">
        <h1 class="text-3xl font-black text-white tracking-tight mb-2">Super <span class="text-accent-400">Ecommerce</span></h1>
        <p class="text-gray-400">{{ t('login.description') }}</p>
      </div>

      <!-- Login Form -->
      <div class="glass-panel p-8 rounded-3xl border-white/5 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <form @submit.prevent="onSubmit" class="space-y-5">
          
          <div>
            <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('login.email') }}</label>
            <div class="relative group">
              <input type="text" required v-model="form.username" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all pl-11" :placeholder="t('login.email')">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 group-focus-within:text-accent-500 transition-colors" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            </div>
          </div>

          <div>
            <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('login.password') }}</label>
            <div class="relative group">
              <input type="password" required v-model="form.password" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all pl-11" :placeholder="t('login.password')">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 group-focus-within:text-accent-500 transition-colors" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
          </div>

          <button type="submit" :disabled="isLoading" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(20,184,166,0.3)] transition-all mt-6 disabled:opacity-50 disabled:cursor-not-allowed">
            {{ isLoading ? t('common.loading') : t('login.submit') }}
          </button>
        </form>

        <div class="mt-6 text-center">
          <p class="text-sm text-gray-400">{{ t('common.noAccount') }} 
            <NuxtLink to="/register" class="text-accent-400 font-bold hover:underline">{{ t('common.register') }}</NuxtLink>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { useI18n } from '@/composables/useI18n'
import { useAuth } from '~/viewmodels/useAuth'

const { handleLogin, isLoading } = useAuth()
const { t } = useI18n()

const form = reactive({
  username: '',
  password: ''
})

const onSubmit = async () => {
  await handleLogin(form)
}
</script>

<style scoped>
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-in-up {
  animation: fadeInUp 0.4s ease-out forwards;
}
</style>
