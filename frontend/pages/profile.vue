<template>
  <div class="max-w-3xl mx-auto space-y-6 animate-fade-in-up pb-12 pt-6">
    <div class="flex items-center gap-4 mb-6">
      <NuxtLink to="/" class="w-10 h-10 rounded-full bg-surface-dark hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      </NuxtLink>
      <h2 class="text-2xl font-black text-white tracking-tight">{{ t('profile.title') }}</h2>
    </div>

    <div class="glass-panel p-6 rounded-3xl border-white/5 space-y-6">
      <div class="flex items-center gap-4 border-b border-white/5 pb-6">
        <div class="w-20 h-20 rounded-full bg-accent-500/20 text-accent-400 flex items-center justify-center text-2xl font-bold">
          S
        </div>
        <div>
          <h3 class="text-xl font-bold text-white">{{ userProfile?.username || t('profile.mockName') }}</h3>
          <p class="text-gray-400">{{ userProfile?.profile?.phone || '-' }}</p>
        </div>
      </div>

      <div class="space-y-4">
        <h4 class="font-bold text-white">{{ t('profile.edit') }}</h4>
        
        <div>
          <label class="block text-sm font-bold text-gray-300 mb-1">{{ t('profile.address') }} <span class="text-red-500">*</span></label>
          <textarea v-model="form.addressDetail" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 transition-all" rows="2" :placeholder="t('register.addressDetailPlaceholder')"></textarea>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-bold text-gray-300 mb-1">{{ t('profile.province') }} <span class="text-red-500">*</span></label>
            <select v-model="form.province" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 transition-all">
              <option value="" disabled selected>{{ t('register.provincePlaceholder') }}</option>
              <option value="bkk">{{ t('profile.bkk') }}</option>
              <option value="cnx">{{ t('profile.cnx') }}</option>
              <option value="chonburi">{{ t('register.chonburi') }}</option>
              <option value="phuket">{{ t('register.phuket') }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-bold text-gray-300 mb-1">{{ t('profile.district') }} <span class="text-red-500">*</span></label>
            <select v-model="form.district" :disabled="!form.province" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500 transition-all disabled:opacity-50">
              <option value="" disabled selected>{{ t('register.districtPlaceholder') }}</option>
              <option v-if="form.province === 'bkk'" value="khlongToei">{{ t('profile.khlongToei') }}</option>
              <option v-if="form.province === 'bkk'" value="chatuchak">{{ t('register.chatuchak') }}</option>
              <option v-if="form.province === 'cnx'" value="mueangChiangMai">{{ t('register.mueangChiangMai') }}</option>
              <option v-if="form.province === 'cnx'" value="hangDong">{{ t('register.hangDong') }}</option>
            </select>
          </div>
        </div>

        <button @click="saveProfile" :disabled="isSaving" class="w-full bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold py-3 rounded-xl transition-all shadow-lg mt-4 disabled:opacity-50">
          {{ isSaving ? '...' : t('profile.save') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from '@/composables/useI18n'
import { authService } from '~/services/authService'

definePageMeta({
  layout: 'customer'
})

const { t } = useI18n()

interface CustomerProfileData {
  phone?: string
  address_detail?: string
  default_province?: string
  default_district?: string
  default_sub_district?: string
  zipcode?: string
}

interface UserProfile {
  id: number
  username: string
  role: string
  status?: string
  profile?: CustomerProfileData
}

const userProfile = ref<UserProfile | null>(null)
const isSaving = ref(false)

const form = ref({
  addressDetail: '',
  province: '',
  district: ''
})

const fetchProfile = async () => {
  try {
    const res = await authService.getProfile()
    if (res.success && res.data) {
      userProfile.value = res.data
      form.value.addressDetail = res.data.profile?.address_detail || ''
      form.value.province = res.data.profile?.default_province || ''
      form.value.district = res.data.profile?.default_district || ''
    }
  } catch (error) {
    console.error('Failed to fetch profile', error)
  }
}

const saveProfile = async () => {
  isSaving.value = true
  try {
    const res = await authService.updateProfile({
      addressDetail: form.value.addressDetail,
      province: form.value.province,
      district: form.value.district
    })
    if (res.success) {
      alert('Profile updated successfully')
      fetchProfile() // Refresh data
    }
  } catch (error) {
    console.error('Failed to update profile', error)
    alert('Failed to update profile')
  } finally {
    isSaving.value = false
  }
}

onMounted(() => {
  fetchProfile()
})
</script>
