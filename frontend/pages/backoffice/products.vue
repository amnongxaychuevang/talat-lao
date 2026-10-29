<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('products.title') }}</h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('products.description') }}</p>
      </div>
      
      <button @click="openAddModal" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(20,184,166,0.3)]">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
        {{ t('products.addNew') }}
      </button>
    </div>

    <!-- Summary (Admin Only) -->
    <div v-if="isAdmin" class="bg-gradient-to-r from-accent-500/20 to-blue-500/20 border border-accent-500/30 rounded-2xl p-6">
      <p class="text-sm text-gray-300">{{ t('products.totalStockValue') }}</p>
      <p class="text-3xl font-black text-white mt-1">฿{{ totalStockValue.toLocaleString(undefined, {minimumFractionDigits: 2}) }} <span class="text-xs font-normal text-gray-400 ml-2">({{ t('common.adminOnly') }})</span></p>
    </div>

    <div class="flex items-center justify-between">
       <div class="relative w-64">
        <input type="text" v-model="searchQuery" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-accent-500 pl-10" :placeholder="t('common.search')">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
      </div>
    </div>

    <!-- Data Table -->
    <div class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div v-if="isLoading && products.length === 0" class="p-8 text-center text-gray-400">
        {{ t('common.loading') }}
      </div>
      <div v-else-if="filteredProducts.length === 0" class="p-8 text-center text-gray-400">
        {{ t('common.noData') }}
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('products.name') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('products.sku') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('products.price') }}</th>
              <th v-if="isAdmin" class="px-6 py-4 font-medium text-right text-yellow-400">{{ t('products.cost') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('products.stock') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('common.action') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-for="product in filteredProducts" :key="product.id" class="hover:bg-white/5 transition-colors group">
              <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-lg bg-surface-darker border border-white/5 shrink-0 flex items-center justify-center text-[10px] text-gray-600">IMG</div>
                  <div>
                    <p class="font-bold text-white">{{ product.name }}</p>
                    <p class="text-[10px] text-gray-500">{{ product.category }} {{ product.color ? '/ ' + product.color : '' }} {{ product.size ? '/ ' + product.size : '' }}</p>
                  </div>
                </div>
              </td>
              <td class="px-6 py-4">
                <p class="font-mono text-gray-400">{{ product.sku }}</p>
              </td>
              <td class="px-6 py-4 text-right">
                <p class="font-bold text-white">฿{{ Number(product.standardPrice).toLocaleString(undefined, {minimumFractionDigits: 2}) }}</p>
              </td>
              <td v-if="isAdmin" class="px-6 py-4 text-right">
                <p class="font-bold text-yellow-400">฿{{ Number(product.costPrice || 0).toLocaleString(undefined, {minimumFractionDigits: 2}) }}</p>
              </td>
              <td class="px-6 py-4 text-right">
                <span :class="product.stockQty > 0 ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'" class="px-2 py-1 rounded text-[10px] font-bold">
                  {{ product.stockQty }} {{ t('common.unit') }}
                </span>
              </td>
              <td class="px-6 py-4 text-right flex items-center justify-end gap-2">
                <button @click="openEditModal(product)" class="text-accent-400 hover:text-white text-xs font-bold bg-accent-500/10 px-3 py-1.5 rounded-lg border border-accent-500/20 transition-colors">{{ t('common.edit') }}</button>
                <button v-if="isAdmin" @click="handleDelete(product)" class="text-red-400 hover:text-white text-xs font-bold bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20 transition-colors">{{ t('common.delete') }}</button>
              </td>
            </tr>

          </tbody>
        </table>
      </div>
    </div>

    <!-- Add / Edit Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div class="glass-panel w-full max-w-lg rounded-2xl overflow-hidden border-white/10 animate-fade-in-up">
        <div class="p-6 border-b border-white/5 flex items-center justify-between">
          <h3 class="text-xl font-bold text-white">{{ editingProduct ? t('products.edit') : t('products.add') }}</h3>
          <button @click="closeModal" class="text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="p-6 space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="col-span-2">
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.name') }} *</label>
              <input type="text" v-model="form.name" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.sku') }} *</label>
              <input type="text" v-model="form.sku" :disabled="editingProduct" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500 disabled:opacity-50">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.category') }}</label>
              <input type="text" v-model="form.category" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.price') }} *</label>
              <input type="number" v-model="form.standardPrice" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div v-if="isAdmin">
              <label class="block text-xs text-yellow-500 mb-1">{{ t('products.cost') }}</label>
              <input type="number" v-model="form.costPrice" class="w-full bg-surface-dark border border-yellow-500/30 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-yellow-500">
            </div>
            <div v-if="!editingProduct">
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.initialStock') }}</label>
              <input type="number" v-model="form.stockQty" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.color') }}</label>
              <input type="text" v-model="form.color" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">{{ t('products.size') }}</label>
              <input type="text" v-model="form.size" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500">
            </div>
          </div>
        </div>
        <div class="p-6 border-t border-white/5 flex justify-end gap-3 bg-surface-darker/50">
          <button @click="closeModal" class="px-4 py-2 rounded-xl text-sm font-bold text-gray-400 hover:text-white transition-colors">{{ t('common.cancel') }}</button>
          <button @click="saveProduct" :disabled="isSaving" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-6 py-2 rounded-xl text-sm transition-colors disabled:opacity-50">
            {{ isSaving ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useProducts } from '~/viewmodels/useProducts'
import { useAuth } from '~/viewmodels/useAuth'

const { t } = useI18n()

definePageMeta({
  layout: 'admin'
})

const { products, isLoading, totalStockValue, fetchProducts, createProduct, updateProduct, deleteProduct } = useProducts()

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

const searchQuery = ref('')
const filteredProducts = computed(() => {
  if (!searchQuery.value) return products.value
  const q = searchQuery.value.toLowerCase()
  return products.value.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
})

// Modal State
const isModalOpen = ref(false)
const isSaving = ref(false)
const editingProduct = ref(null)

const form = ref({
  sku: '',
  name: '',
  standardPrice: 0,
  costPrice: 0,
  category: '',
  color: '',
  size: '',
  stockQty: 0
})

onMounted(() => {
  fetchProducts()
})

const openAddModal = () => {
  editingProduct.value = null
  form.value = {
    sku: '', name: '', standardPrice: 0, costPrice: 0, category: '', color: '', size: '', stockQty: 0
  }
  isModalOpen.value = true
}

const openEditModal = (product) => {
  editingProduct.value = product
  form.value = {
    sku: product.sku,
    name: product.name,
    standardPrice: product.standardPrice,
    costPrice: product.costPrice || 0,
    category: product.category || '',
    color: product.color || '',
    size: product.size || ''
  }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
}

const saveProduct = async () => {
  if (!form.value.name || !form.value.sku || form.value.standardPrice === '') {
    alert(t('products.errorRequiredFields'))
    return
  }

  isSaving.value = true
  const payload = {
    sku: form.value.sku,
    name: form.value.name,
    standardPrice: Number(form.value.standardPrice),
    costPrice: Number(form.value.costPrice),
    category: form.value.category,
    color: form.value.color,
    size: form.value.size
  }

  let success = false
  if (editingProduct.value) {
    success = await updateProduct(editingProduct.value.id, payload)
  } else {
    payload.stockQty = Number(form.value.stockQty)
    success = await createProduct(payload)
  }

  isSaving.value = false
  if (success) {
    closeModal()
  }
}

const handleDelete = async (product) => {
  await deleteProduct(product.id)
}
</script>
