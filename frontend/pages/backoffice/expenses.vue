<template>
  <div class="max-w-5xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('expenses.title') }}</h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('expenses.description') }}</p>
      </div>
      
      <button @click="openCreateModal" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(20,184,166,0.3)]">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
        {{ t('expenses.addNew') }}
      </button>
    </div>

    <!-- Summary -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-surface-dark border border-white/5 rounded-2xl p-4">
        <p class="text-xs text-gray-400">{{ t('expenses.totalApproved') }}</p>
        <p class="text-2xl font-black text-red-400 mt-1">฿{{ totalApproved.toLocaleString() }}</p>
      </div>
      <div class="bg-surface-dark border border-white/5 rounded-2xl p-4">
        <p class="text-xs text-gray-400">{{ t('expenses.pending') }}</p>
        <p class="text-2xl font-black text-yellow-400 mt-1">{{ pendingCount }} {{ t('expenses.items') }}</p>
      </div>
    </div>

    <!-- Data Table -->
      <div class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div v-if="isLoading" class="p-8 text-center text-gray-400">{{ t('common.loading') }}</div>
      <div v-else-if="expenses.length === 0" class="p-8 text-center text-gray-400">{{ t('common.noData') }}</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('expenses.dateUser') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('expenses.titleCol') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('expenses.amount') }}</th>
              <th class="px-6 py-4 font-medium text-center">{{ t('common.status') }}</th>
              <th class="px-6 py-4 font-medium text-right">{{ t('expenses.adminAction') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            
            <tr v-for="expense in expenses" :key="expense.id" class="hover:bg-white/5 transition-colors group">
              <td class="px-6 py-4">
                <p class="font-mono text-white text-sm">{{ new Date(expense.created_at).toLocaleDateString('th-TH') }}</p>
                <p class="text-[10px] text-gray-400">{{ expense.created_by?.username }}</p>
              </td>
              <td class="px-6 py-4">
                <p class="font-bold text-white">{{ expense.title }}</p>
                <p class="text-[10px] text-gray-500">{{ expense.note || '-' }}</p>
              </td>
              <td class="px-6 py-4 text-right">
                <p class="font-bold text-white">฿{{ Number(expense.amount).toLocaleString() }}</p>
              </td>
              <td class="px-6 py-4 text-center">
                <span v-if="expense.status === 'pending'" class="bg-yellow-500/10 text-yellow-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('expenses.pending') }}</span>
                <span v-else-if="expense.status === 'approved'" class="bg-green-500/10 text-green-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('expenses.approved') }}</span>
                <span v-else class="bg-red-500/10 text-red-400 px-2 py-1 rounded text-[10px] font-bold">{{ t('expenses.rejected') }}</span>
              </td>
              <td class="px-6 py-4 text-right flex items-center justify-end gap-2">
                <template v-if="expense.status === 'pending' && isAdmin">
                  <button @click="handleApprove(expense.id)" class="text-green-400 hover:text-white text-xs font-bold bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20 transition-colors">{{ t('expenses.approve') }}</button>
                  <button @click="handleReject(expense.id)" class="text-red-400 hover:text-white text-xs font-bold bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20 transition-colors">{{ t('expenses.reject') }}</button>
                </template>
                <template v-else>
                  <span class="text-[10px] text-gray-500">{{ expense.status === 'pending' ? t('expenses.pendingAdmin') : t('expenses.by') + (expense.approved_by?.username || t('expenses.system')) }}</span>
                </template>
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
          <h3 class="text-xl font-bold text-white">{{ t('expenses.addNew') }}</h3>
          <button @click="closeModal" class="text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="p-6 space-y-4">
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('expenses.titleCol') }}</label>
            <input type="text" v-model="form.title" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500" :placeholder="t('expenses.titlePlaceholder')">
          </div>
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('expenses.amount') }} (฿)</label>
            <input type="number" v-model="form.amount" min="0" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500" :placeholder="t('expenses.amountPlaceholder')">
          </div>
          <div>
            <label class="block text-xs text-gray-400 mb-1">{{ t('expenses.note') }}</label>
            <textarea v-model="form.note" rows="3" class="w-full bg-surface-dark border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500" :placeholder="t('expenses.notePlaceholder')"></textarea>
          </div>
        </div>
        <div class="p-6 border-t border-white/5 flex justify-end gap-3 bg-surface-darker/50">
          <button @click="closeModal" class="px-4 py-2 rounded-xl text-sm font-bold text-gray-400 hover:text-white transition-colors">{{ t('common.cancel') }}</button>
          <button @click="submitExpense" :disabled="isSubmitting || !form.title || !form.amount" class="bg-accent-500 hover:bg-accent-400 text-surface-darker font-bold px-6 py-2 rounded-xl text-sm transition-colors disabled:opacity-50">
            {{ isSubmitting ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { expenseService } from '~/services/expenseService'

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

const expenses = ref([])
const isLoading = ref(true)

const fetchExpenses = async () => {
  try {
    isLoading.value = true
    const res = await expenseService.getAll()
    if (res.success) {
      expenses.value = res.data
    }
  } catch(e) {
    console.error(e)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchExpenses()
})

const totalApproved = computed(() => {
  return expenses.value.filter(e => e.status === 'approved').reduce((sum, e) => sum + Number(e.amount), 0)
})

const pendingCount = computed(() => {
  return expenses.value.filter(e => e.status === 'pending').length
})

// Modal state
const isModalOpen = ref(false)
const isSubmitting = ref(false)
const form = ref({
  title: '',
  amount: null,
  note: ''
})

const openCreateModal = () => {
  form.value = { title: '', amount: null, note: '' }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
}

const submitExpense = async () => {
  if (!form.value.title || !form.value.amount) return
  try {
    isSubmitting.value = true
    const res = await expenseService.create(form.value)
    if (res.success) {
      closeModal()
      fetchExpenses() // reload list to get relations
    }
  } catch(e) {
    alert(t('expenses.errorSave'))
  } finally {
    isSubmitting.value = false
  }
}

const handleApprove = async (id) => {
  if (!confirm(t('expenses.confirmApprove'))) return
  try {
    const res = await expenseService.approve(id)
    if (res.success) {
      fetchExpenses()
    }
  } catch(e) {
    alert(t('expenses.errorApprove'))
  }
}

const handleReject = async (id) => {
  if (!confirm(t('expenses.confirmReject'))) return
  try {
    const res = await expenseService.reject(id)
    if (res.success) {
      fetchExpenses()
    }
  } catch(e) {
    alert(t('expenses.errorReject'))
  }
}
</script>
