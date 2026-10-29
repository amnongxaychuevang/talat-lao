<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('customers.title') }}</h2>
        <p class="text-sm text-gray-400 mt-1">จัดการข้อมูลลูกค้า</p>
      </div>
      
      <div class="relative w-64">
        <input type="text" v-model="searchQuery" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-accent-500 pl-10" :placeholder="t('common.search')">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
      </div>
    </div>

    <!-- Data Table -->
    <div class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div v-if="isLoading" class="p-8 text-center text-gray-400">
        {{ t('common.loading') }}...
      </div>
      <div v-else-if="filteredCustomers.length === 0" class="p-8 text-center text-gray-400">
        {{ t('customers.notFound') }}
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('customers.name') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('customers.totalSpent') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('common.action') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-for="customer in filteredCustomers" :key="customer.id" class="hover:bg-white/5 transition-colors group">
              <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-accent-500/20 text-accent-400 flex items-center justify-center font-bold text-xs shrink-0">
                    {{ customer.username ? customer.username.charAt(0).toUpperCase() : 'U' }}
                  </div>
                  <div>
                    <p class="font-bold text-white">{{ customer.username }}</p>
                    <p class="text-[10px] text-gray-400">{{ customer.email || 'ไม่มีอีเมล' }} | {{ customer.phone || 'ไม่มีเบอร์โทร' }}</p>
                  </div>
                </div>
              </td>
              <td class="px-6 py-4 text-right">
                <p class="font-bold text-white">฿{{ customer.totalSpent.toLocaleString(undefined, {minimumFractionDigits: 2}) }}</p>
                <p class="text-[10px] text-gray-500">{{ customer.totalOrders }} {{ t('customers.orders') }}</p>
              </td>
              <td class="px-6 py-4 text-right flex items-center justify-end gap-2">
                <button @click="openEditModal(customer)" class="text-accent-400 hover:text-white text-xs font-bold bg-accent-500/10 px-3 py-1.5 rounded-lg border border-accent-500/20 transition-colors">{{ t('common.edit') }}</button>
                <button v-if="isAdmin" @click="handleDelete(customer.id)" class="text-red-400 hover:text-white text-xs font-bold bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20 transition-colors">{{ t('common.delete') }}</button>
              </td>
            </tr>

          </tbody>
        </table>
      </div>
    </div>

    <!-- Edit Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div class="glass-panel w-full max-w-lg rounded-2xl overflow-hidden border-white/10 animate-fade-in-up">
        <div class="p-6 border-b border-white/5 flex items-center justify-between">
          <h3 class="text-xl font-bold text-white">{{ t('customers.editTitle') }}</h3>
          <button @click="closeModal" class="text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="p-6 space-y-4">
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('customers.name') }}</label>
            <input type="text" v-model="form.username" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
          </div>
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('customers.phone') }}</label>
            <input type="text" v-model="form.phone" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
          </div>
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('customers.address') }}</label>
            <textarea v-model="form.address_detail" rows="3" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500"></textarea>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-gray-400 mb-1">จังหวด</label>
              <input type="text" v-model="form.default_province" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">รหัสไปรษณีย์</label>
              <input type="text" v-model="form.zipcode" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
          </div>
        </div>
        <div class="p-6 border-t border-white/5 flex justify-end gap-3 bg-surface-darker/50">
          <button @click="closeModal" class="px-4 py-2 rounded-xl text-sm font-bold text-gray-400 hover:text-white transition-colors">{{ t('common.cancel') }}</button>
          <button @click="submitEdit" :disabled="isSubmitting" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-6 py-2 rounded-xl text-sm transition-colors disabled:opacity-50">
            {{ isSubmitting ? t('common.loading') : t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { customerService } from '~/services/customerService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

const token = useCookie('auth_token').value
const getRoleFromToken = () => {
  if (!token) return 'customer'
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return payload.role
  } catch(e) {
    return 'customer'
  }
}
const role = ref(getRoleFromToken())
const isAdmin = computed(() => role.value === 'admin')

const customers = ref([])
const isLoading = ref(true)
const searchQuery = ref('')

const fetchCustomers = async () => {
  try {
    isLoading.value = true
    const res = await customerService.getAll()
    if (res.success) {
      customers.value = res.data
    }
  } catch (e) {
    console.error(e)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchCustomers()
})

const filteredCustomers = computed(() => {
  if (!searchQuery.value) return customers.value
  const q = searchQuery.value.toLowerCase()
  return customers.value.filter(c => 
    c.username.toLowerCase().includes(q) || 
    (c.phone && c.phone.includes(q))
  )
})

// Modal State
const isModalOpen = ref(false)
const isSubmitting = ref(false)
const form = ref({
  id: null,
  username: '',
  phone: '',
  address_detail: '',
  default_province: '',
  zipcode: ''
})

const openEditModal = (customer) => {
  form.value = { 
    id: customer.id,
    username: customer.username, 
    phone: customer.phone || '',
    address_detail: customer.address_detail || '',
    default_province: customer.default_province || '',
    zipcode: customer.zipcode || ''
  }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
}

const submitEdit = async () => {
  try {
    isSubmitting.value = true
    const res = await customerService.update(form.value.id, {
      username: form.value.username,
      phone: form.value.phone,
      address_detail: form.value.address_detail,
      default_province: form.value.default_province,
      zipcode: form.value.zipcode
    })
    
    if (res.success) {
      const index = customers.value.findIndex(c => c.id === form.value.id)
      if (index !== -1) {
        // Keep stats intact when updating
        customers.value[index] = { ...customers.value[index], ...res.data }
      }
      closeModal()
      alert('แก้ไขข้อมูลสำเร็จ')
    }
  } catch(e) {
    console.error(e)
    alert('เกิดข้อผิดพลาดในการบันทึก')
  } finally {
    isSubmitting.value = false
  }
}

const handleDelete = async (id) => {
  if (!confirm('คุณแน่ใจหรือไม่ว่าต้องการลบบัญชีลูกค้านี้? ข้อมูลการสั่งซื้ออาจได้รับผลกระทบ')) return;
  try {
    const res = await customerService.delete(id)
    if (res.success) {
      customers.value = customers.value.filter(c => c.id !== id)
      alert('ลบข้อมูลลูกค้าเรียบร้อย')
    }
  } catch(e) {
    alert('เกิดข้อผิดพลาดในการลบข้อมูล')
  }
}
</script>
