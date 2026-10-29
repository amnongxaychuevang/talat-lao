<template>
  <div class="min-h-screen bg-surface-darker flex items-center justify-center p-4 selection:bg-accent-500 selection:text-surface-darker">
    <div class="w-full max-w-md animate-fade-in-up">
      <!-- Logo & Header -->
      <div class="text-center mb-8">
        <h1 class="text-3xl font-black text-white tracking-tight mb-2">Super <span class="text-accent-400">Ecommerce</span></h1>
        <p class="text-gray-400">{{ t('register.subtitle') }}</p>
      </div>

      <!-- Registration Form -->
      <div class="glass-panel p-8 rounded-3xl border-white/5 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <form @submit.prevent="onSubmit" class="space-y-5">
          
          <div>
            <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.usernameLabel') }} <span class="text-red-400">*</span></label>
            <div class="relative group">
              <input type="text" required v-model="form.username" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all pl-11" :placeholder="t('register.usernamePlaceholder')">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 group-focus-within:text-accent-500 transition-colors" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            </div>
          </div>

          <div>
            <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.passwordLabel') }} <span class="text-red-400">*</span></label>
            <div class="relative group">
              <input type="password" required v-model="form.password" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all pl-11" :placeholder="t('register.passwordPlaceholder')">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 group-focus-within:text-accent-500 transition-colors" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
          </div>

          <div>
            <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.phoneLabel') }} <span class="text-red-400">*</span></label>
            <div class="relative group">
              <input type="tel" required v-model="form.phone" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all pl-11" :placeholder="t('register.phonePlaceholder')">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 group-focus-within:text-accent-500 transition-colors" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
            </div>
          </div>

          <div class="pt-2 border-t border-white/5 mt-4">
            <h3 class="text-sm font-bold text-white mb-4">{{ t('register.addressTitle') }}</h3>
            
            <div class="space-y-4">
              <div>
                <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.addressDetailLabel') }} <span class="text-red-400">*</span></label>
                <textarea required v-model="form.addressDetail" rows="2" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all resize-none" :placeholder="t('register.addressDetailPlaceholder')"></textarea>
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.provinceLabel') }} <span class="text-red-400">*</span></label>
                  <select required v-model="form.province" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-gray-300 focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all appearance-none cursor-pointer">
                    <option value="" disabled selected>{{ t('register.provincePlaceholder') }}</option>
                    <option value="bkk">{{ t('register.bkk') }}</option>
                    <option value="cnx">{{ t('register.cnx') }}</option>
                    <option value="chonburi">{{ t('register.chonburi') }}</option>
                    <option value="phuket">{{ t('register.phuket') }}</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-gray-400 mb-1.5 font-medium pl-1">{{ t('register.districtLabel') }} <span class="text-red-400">*</span></label>
                  <select required v-model="form.district" :disabled="!form.province" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-gray-300 focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-all appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                    <option value="" disabled selected>{{ t('register.districtPlaceholder') }}</option>
                    <option v-if="form.province === 'bkk'" value="khlongToei">{{ t('register.khlongToei') }}</option>
                    <option v-if="form.province === 'bkk'" value="chatuchak">{{ t('register.chatuchak') }}</option>
                    <option v-if="form.province === 'cnx'" value="mueangChiangMai">{{ t('register.mueangChiangMai') }}</option>
                    <option v-if="form.province === 'cnx'" value="hangDong">{{ t('register.hangDong') }}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <button type="submit" :disabled="isLoading" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(20,184,166,0.3)] transition-all mt-6 disabled:opacity-50 disabled:cursor-not-allowed">
            {{ isLoading ? t('register.loading') : t('register.submit') }}
          </button>
        </form>

        <div class="mt-6 text-center">
          <p class="text-sm text-gray-400">{{ t('register.alreadyHaveAccount') }} 
            <NuxtLink to="/login" class="text-accent-400 font-bold hover:underline">{{ t('register.login') }}</NuxtLink>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { useAuth } from '~/viewmodels/useAuth'
import { useI18n } from '@/composables/useI18n'

const { handleRegister, isLoading } = useAuth()
const { t } = useI18n()

const form = reactive({
  username: '',
  password: '',
  phone: '',
  addressDetail: '',
  province: '',
  district: '',
  subDistrict: '',
  zipcode: ''
})

const onSubmit = async () => {
  await handleRegister(form)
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
