<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search, filters and Excel on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('expense.search_placeholder')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="category" class="input-field w-auto shrink-0" :aria-label="$t('expense.category')" @change="reload">
            <option value="">{{ $t('expense.all_categories') }}</option>
            <option v-for="c in EXPENSE_CATEGORIES" :key="c" :value="c">{{ $t(`expenseCategory.${c}`) }}</option>
          </select>
          <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('product.status')" @change="reload">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="s in ['pending', 'approved', 'rejected']" :key="s" :value="s">{{ $t(`approval.${s}`) }}</option>
          </select>
          <ExportButtons class="shrink-0" path="/expenses/export" :filters="{ search, status, category }" :file-name="`expenses-${shopToday()}`" />
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openCreate"><AppIcon name="plus" class="h-4 w-4" />{{ $t('expense.add') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !expenses.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!expenses.length" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('expense.no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('expense.title') }}</th>
              <th>{{ $t('common.note') }}</th>
              <th>{{ $t('expense.category') }}</th>
              <th class="text-right">{{ $t('expense.amount') }}</th>
              <th>{{ $t('stockImport.created_by') }}</th>
              <th>{{ $t('stockImport.approved_by') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, idx) in expenses" :key="e.expenseId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + idx + 1 }}</td>
              <td class="font-mono text-xs font-semibold">{{ e.expenseNo }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(e.createdAt) }}</td>
              <td class="font-medium max-w-[240px] truncate" :title="e.title">{{ e.title }}</td>
              <td class="max-w-[200px] truncate" :class="e.note ? '' : 'text-ink-subtle'" :title="e.note || undefined">{{ e.note || '—' }}</td>
              <td><span class="badge-neutral">{{ $t(`expenseCategory.${e.category}`) }}</span></td>
              <td class="text-right tnum font-semibold">{{ f.money(e.amount) }}</td>
              <td>{{ e.creator?.username ?? '—' }}</td>
              <td :class="e.approver ? '' : 'text-ink-subtle'">{{ e.approver?.username ?? '—' }}</td>
              <td><StatusBadge :status="e.status" group="approval" /></td>
              <td class="text-right whitespace-nowrap space-x-1.5">
                <template v-if="authStore.isAdmin && e.status === 'pending'">
                  <button type="button" class="icon-btn-success" :title="$t('approval.approve')" :aria-label="$t('approval.approve')" @click="decide(e, 'approve')"><AppIcon name="check" class="h-4 w-4" /></button>
                  <button type="button" class="icon-btn-danger" :title="$t('approval.reject')" :aria-label="$t('approval.reject')" @click="decide(e, 'reject')"><AppIcon name="close" class="h-4 w-4" /></button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <AppModal v-model:open="modalOpen" :title="$t('expense.add')" size="sm">
      <form id="expense-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('expense.title') }}</span>
          <input v-model.trim="form.title" class="input-field" required maxlength="200" >
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5 min-w-0">
            <span class="text-sm font-semibold">{{ $t('expense.category') }}</span>
            <select v-model="form.category" class="input-field min-w-0">
              <option v-for="c in EXPENSE_CATEGORIES" :key="c" :value="c">{{ $t(`expenseCategory.${c}`) }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-semibold">{{ $t('expense.amount') }}</span>
              <span v-if="form.amount" class="text-xs font-bold text-primary tnum">{{ f.money(form.amount) }}</span>
            </div>
            <input v-model.number="form.amount" type="number" min="0.01" step="0.01" class="input-field min-w-0 tnum" required >
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <textarea v-model.trim="form.note" rows="2" class="input-field" maxlength="1000" />
        </label>
        <p class="text-xs text-ink-subtle">{{ authStore.isAdmin ? $t('expense.admin_hint') : $t('expense.employee_hint') }}</p>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="modalOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="expense-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import ExportButtons from '../../components/admin/ExportButtons.vue';
import { onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { expenseRepository } from '../../infrastructure/api/ExpenseRepository';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '../../domain/models/Expense';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { shopToday, useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();

const expenses = ref<Expense[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref(String(route.query.status ?? ''));
const category = ref('');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await expenseRepository.getExpenses({ search: search.value, status: status.value || undefined, category: category.value || undefined, page: page.value, limit: limit.value });
    expenses.value = res.expenses;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const { input, search, onInput, clear } = useSearch(reload);
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

const modalOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const form = reactive({ title: '', amount: 0, category: 'other' as ExpenseCategory, note: '' });

const openCreate = () => {
  Object.assign(form, { title: '', amount: 0, category: 'other', note: '' });
  formError.value = '';
  modalOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    await expenseRepository.createExpense({ ...form, note: form.note || undefined });
    modalOpen.value = false;
    reload();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const decide = async (e: Expense, decision: 'approve' | 'reject') => {
  const ok = await dialog.confirm({
    message: t(decision === 'approve' ? 'expense.approve_confirm' : 'expense.reject_confirm', { title: e.title, amount: f.money(e.amount) }),
    tone: decision === 'approve' ? 'primary' : 'danger',
    onConfirm: () => expenseRepository.decideExpense(e.expenseId, decision),
  });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['expense'], () => void load());
</script>
