<template>
  <div class="max-w-6xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight flex items-center gap-4">
          <NuxtLink to="/backoffice/stock" class="w-8 h-8 rounded-full bg-surface-dark hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" /></svg>
          </NuxtLink>
          {{ t('stock.importTitle') }}
        </h2>
        <p class="text-sm text-gray-400 mt-1 ml-12">{{ t('stock.importDesc') }}</p>
      </div>
      
      <button @click="openCreateModal" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(20,184,166,0.3)]">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
        {{ t('stock.createImport') }}
      </button>
    </div>

    <!-- Data Table -->
    <div class="glass-panel rounded-3xl overflow-hidden border-white/5 mt-8">
      <div v-if="isLoading" class="p-8 text-center text-gray-400">
        {{ t('stock.loading') }}
      </div>
      <div v-else-if="imports.length === 0" class="p-8 text-center text-gray-400">
        {{ t('stock.noHistory') }}
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('expenses.dateUser') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('stock.productSku') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('stock.importQty') }}</th>
              <th v-if="isAdmin" class="px-6 py-4 font-medium text-right text-purple-400">{{ t('stock.costPerUnitAdmin') }}</th>
              <th class="px-6 py-4 font-medium text-center">{{ t('common.status') }}</th>
              <th v-if="isAdmin" class="px-6 py-4 font-medium text-right">{{ t('expenses.adminAction') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-for="item in imports" :key="item.id" class="hover:bg-white/5 transition-colors group" :class="{'opacity-70': item.status !== 'pending'}">
              <td class="px-6 py-4">
                <p class="font-mono text-white text-sm">{{ formatDate(item.created_at) }}</p>
                <p class="text-[10px] text-gray-400">{{ t('stock.recorder') }}{{ item.created_by?.username || 'Unknown' }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="font-bold text-white">{{ item.product?.name || t('stock.unknownProduct') }}</p>
                <p class="text-[10px] text-gray-500 font-mono">{{ item.product?.sku }}</p>
              </td>
              <td class="px-6 py-4 text-right">
                <p class="font-bold text-accent-400">+{{ item.qty }} {{ t('stock.pcs') }}</p>
              </td>
              <td v-if="isAdmin" class="px-6 py-4 text-right">
                <p class="font-bold text-white">฿{{ item.cost_per_unit ? Number(item.cost_per_unit).toLocaleString(undefined, {minimumFractionDigits: 2}) : '-' }}</p>
              </td>
              <td class="px-6 py-4 text-center">
                <span v-if="item.status === 'pending'" class="bg-yellow-500/10 text-yellow-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('stock.pendingReview') }}</span>
                <span v-else-if="item.status === 'approved'" class="bg-green-500/10 text-green-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('stock.stocked') }}</span>
                <span v-else-if="item.status === 'rejected'" class="bg-red-500/10 text-red-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('stock.rejected') }}</span>
              </td>
              <td v-if="isAdmin" class="px-6 py-4 text-right">
                <div v-if="item.status === 'pending'" class="flex items-center justify-end gap-2">
                  <button @click="handleApprove(item.id)" class="text-green-400 hover:text-white text-xs font-bold bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20 transition-colors">{{ t('expenses.approve') }}</button>
                  <button @click="handleReject(item.id)" class="text-red-400 hover:text-white text-xs font-bold bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20 transition-colors">{{ t('expenses.reject') }}</button>
                </div>
                <div v-else class="text-[10px] text-gray-500">
                  {{ t('stock.byUser') }}{{ item.approved_by?.username || 'Admin' }}
                </div>
              </td>
            </tr>

          </tbody>
        </table>
      </div>
    </div>

    <!-- Create Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div class="glass-panel w-full max-w-lg rounded-2xl overflow-hidden border-white/10 animate-fade-in-up">
        <div class="p-6 border-b border-white/5 flex items-center justify-between">
          <h3 class="text-xl font-bold text-white">{{ t('stock.createImport') }}</h3>
          <button @click="closeModal" class="text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="p-6 space-y-4">
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('stock.selectProductReq') }}</label>
            <select v-model="form.productId" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
              <option value="" disabled>{{ t('stock.selectProduct') }}</option>
              <option v-for="product in products" :key="product.id" :value="product.id">
                [{{ product.sku }}] {{ product.name }} ({{ t('stock.remaining') }} {{ product.stockQty }})
              </option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('stock.qtyImport') }}</label>
              <input type="number" v-model="form.qty" min="1" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div v-if="isAdmin">
              <label class="block text-xs text-yellow-500 mb-1">{{ t('stock.costPerUnit') }}</label>
              <input type="number" v-model="form.costPerUnit" min="0" class="w-full bg-surface-dark border border-yellow-500/30 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-yellow-500">
            </div>
          </div>
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('stock.noteOpt') }}</label>
            <input type="text" v-model="form.note" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
          </div>
          
          <div v-if="isAdmin" class="bg-blue-500/10 border border-blue-500/20 p-3 rounded-lg text-[10px] text-blue-400">
            {{ t('stock.adminWarning') }}
          </div>
          <div v-else class="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg text-[10px] text-yellow-400">
            {{ t('stock.staffWarning') }}
          </div>
        </div>
        <div class="p-6 border-t border-white/5 flex justify-end gap-3 bg-surface-darker/50">
          <button @click="closeModal" class="px-4 py-2 rounded-xl text-sm font-bold text-gray-400 hover:text-white transition-colors">{{ t('common.cancel') }}</button>
          <button @click="submitImport" :disabled="isSubmitting" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-6 py-2 rounded-xl text-sm transition-colors disabled:opacity-50">
            {{ isSubmitting ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useProducts } from '~/viewmodels/useProducts'
import { stockImportService } from '~/services/stockImportService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()
const { products, fetchProducts } = useProducts()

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

const imports = ref([])
const isLoading = ref(true)

const fetchImports = async () => {
  try {
    isLoading.value = true
    const res = await stockImportService.getAll()
    if (res.success) {
      imports.value = res.data
    }
  } catch (e) {
    console.error(e)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchProducts()
  fetchImports()
})

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('th-TH', { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute: '2-digit' 
  })
}

// Modal State
const isModalOpen = ref(false)
const isSubmitting = ref(false)
const form = ref({
  productId: '',
  qty: 0,
  costPerUnit: 0,
  note: ''
})

const openCreateModal = () => {
  form.value = { productId: '', qty: 0, costPerUnit: 0, note: '' }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
}

const submitImport = async () => {
  if (!form.value.productId || form.value.qty <= 0) {
    alert(t('stock.errorSelectProduct'))
    return
  }

  try {
    isSubmitting.value = true
    const payload = {
      productId: Number(form.value.productId),
      qty: Number(form.value.qty),
      note: form.value.note
    }
    if (isAdmin.value && form.value.costPerUnit > 0) {
      payload.costPerUnit = Number(form.value.costPerUnit)
    }

    const res = await stockImportService.create(payload)
    if (res.success) {
      imports.value.unshift(res.data)
      alert(isAdmin.value ? t('stock.importSuccessAdmin') : t('stock.importSuccessStaff'))
      closeModal()
    }
  } catch(e) {
    console.error(e)
    alert(t('expenses.errorSave'))
  } finally {
    isSubmitting.value = false
  }
}

const handleApprove = async (id) => {
  if (!confirm(t('stock.confirmApproveImport'))) return;
  try {
    const res = await stockImportService.approve(id)
    if (res.success) {
      const index = imports.value.findIndex(i => i.id === id)
      if (index !== -1) {
        imports.value[index] = res.data
      }
      alert(t('stock.approveSuccess'))
    }
  } catch(e) {
    alert(t('expenses.errorApprove'))
  }
}

const handleReject = async (id) => {
  if (!confirm(t('stock.confirmRejectImport'))) return;
  try {
    const res = await stockImportService.reject(id)
    if (res.success) {
      const index = imports.value.findIndex(i => i.id === id)
      if (index !== -1) {
        imports.value[index] = res.data
      }
    }
  } catch(e) {
    alert(t('expenses.errorReject'))
  }
}
</script>
