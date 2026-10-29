<template>
  <div class="max-w-7xl mx-auto space-y-6 animate-fade-in-up pb-12">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-white tracking-tight">{{ t('logs.title') }}</h2>
        <p class="text-sm text-gray-400 mt-1">{{ t('logs.description') }}</p>
      </div>

      <div class="flex gap-2">
        <button @click="setTab('activity')" :class="['px-4 py-2 rounded-xl text-sm font-bold transition-colors', currentTab === 'activity' ? 'bg-accent-500 text-surface-darker' : 'bg-surface-dark text-gray-400 border border-white/10']">
          {{ t('logs.activity') }}
        </button>
        <button @click="setTab('expenses')" :class="['px-4 py-2 rounded-xl text-sm font-bold transition-colors', currentTab === 'expenses' ? 'bg-accent-500 text-surface-darker' : 'bg-surface-dark text-gray-400 border border-white/10']">
          {{ t('logs.expenses') }}
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="flex justify-center py-16">
      <div class="animate-spin w-8 h-8 border-2 border-accent-500 border-t-transparent rounded-full"></div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="text-center py-16 text-red-400">
      <p>{{ error }}</p>
      <button @click="loadLogs" class="mt-4 px-4 py-2 bg-accent-500 text-black rounded-xl text-sm font-bold">{{ t('common.retry') }}</button>
    </div>

    <!-- Data Table -->
    <div v-else class="glass-panel rounded-3xl overflow-hidden border-white/5">
      <div class="overflow-x-auto">

        <!-- Activity Logs (Orders) -->
        <table v-if="currentTab === 'activity'" class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('common.date') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.operator') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.type') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.details') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.amount') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            <tr v-if="activityLogs.length === 0">
              <td colspan="5" class="px-6 py-10 text-center text-gray-500">{{ t('common.noData') }}</td>
            </tr>
            <tr v-for="log in activityLogs" :key="log.id" class="hover:bg-white/5 transition-colors">
              <td class="px-6 py-4 text-gray-400 text-xs">{{ formatDate(log.created_at) }}</td>
              <td class="px-6 py-4 font-bold text-white">{{ log.user }}</td>
              <td class="px-6 py-4">
                <span class="bg-blue-500/10 text-blue-400 px-2 py-1 rounded text-[10px] font-bold">ORDER</span>
              </td>
              <td class="px-6 py-4 text-gray-300 text-xs">{{ log.action }}</td>
              <td class="px-6 py-4 text-accent-400 font-bold text-sm">{{ log.detail }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Expense Logs -->
        <table v-if="currentTab === 'expenses'" class="w-full text-left text-sm whitespace-nowrap">
          <thead class="text-xs uppercase text-gray-500 bg-surface-dark/30 border-b border-white/5">
            <tr>
              <th class="px-6 py-4 font-medium">{{ t('common.date') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.item') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.amount') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('logs.createdBy') }}</th>
              <th class="px-6 py-4 font-medium">{{ t('common.status') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            <tr v-if="expenseLogs.length === 0">
              <td colspan="5" class="px-6 py-10 text-center text-gray-500">{{ t('common.noData') }}</td>
            </tr>
            <tr v-for="log in expenseLogs" :key="log.id" class="hover:bg-white/5 transition-colors">
              <td class="px-6 py-4 text-gray-400 text-xs">{{ formatDate(log.created_at) }}</td>
              <td class="px-6 py-4 font-bold text-white">{{ log.title }}</td>
              <td class="px-6 py-4 text-orange-400 font-bold">฿{{ log.amount.toLocaleString() }}</td>
              <td class="px-6 py-4 text-gray-300">{{ log.created_by }}</td>
              <td class="px-6 py-4">
                <span v-if="log.status === 'approved'" class="bg-green-500/10 text-green-400 px-2 py-1 rounded text-[10px] font-bold border border-green-500/20">APPROVED</span>
                <span v-else-if="log.status === 'rejected'" class="bg-red-500/10 text-red-400 px-2 py-1 rounded text-[10px] font-bold border border-red-500/20">REJECTED</span>
                <span v-else class="bg-yellow-500/10 text-yellow-400 px-2 py-1 rounded text-[10px] font-bold border border-yellow-500/20">PENDING</span>
              </td>
            </tr>
          </tbody>
        </table>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getActivityLogs, getExpenseLogs } from '~/services/logService'

definePageMeta({
  layout: 'admin'
})

const { t } = useI18n()

const currentTab = ref('activity')
const activityLogs = ref([])
const expenseLogs = ref([])
const isLoading = ref(true)
const error = ref(null)

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleString('th-TH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

const setTab = async (tab) => {
  currentTab.value = tab
}

const loadLogs = async () => {
  isLoading.value = true
  error.value = null
  try {
    const [activity, expenses] = await Promise.all([
      getActivityLogs(),
      getExpenseLogs()
    ])
    activityLogs.value = activity
    expenseLogs.value = expenses
  } catch (e) {
    error.value = e.message
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadLogs()
})
</script>
