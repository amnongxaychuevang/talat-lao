<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="search" :placeholder="$t('employees.search_placeholder')" @clear="search = ''" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <label
            :class="[
              'inline-flex items-center gap-2 h-9 px-3 rounded border text-sm cursor-pointer select-none shrink-0 whitespace-nowrap transition-colors',
              showInactive ? 'bg-primary-soft border-primary text-primary-ink font-semibold' : 'bg-surface border-line-strong text-ink-muted hover:bg-surface-2 hover:text-ink'
            ]"
          >
            <input v-model="showInactive" type="checkbox" class="sr-only">
            <span :class="['w-7 h-4 rounded-full p-0.5 transition-colors flex items-center', showInactive ? 'bg-primary' : 'bg-line-strong']">
              <span :class="['w-3 h-3 rounded-full bg-white shadow-xs transition-transform', showInactive ? 'translate-x-3' : 'translate-x-0']" />
            </span>
            <span>{{ $t('supplier.show_inactive') }}</span>
          </label>
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openEditor(null)">
            <AppIcon name="plus" class="h-4 w-4" />{{ $t('employees.add') }}
          </button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!filtered.length" icon="users" :message="$t('employees.none')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('auth.full_name') }}</th>
              <th>{{ $t('employees.position') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th>{{ $t('employees.user_account') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in filtered" :key="e.employeeId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="font-semibold">{{ e.fullName }}</td>
              <td>{{ e.position ?? '—' }}</td>
              <td class="tnum">{{ e.phone ?? '—' }}</td>
              <td>
                <span v-if="e.user" class="badge-info">{{ e.user.username }}</span>
                <span v-else class="badge-neutral">{{ $t('employees.no_user') }}</span>
              </td>
              <td>
                <span :class="e.isActive ? 'badge-success' : 'badge-danger'">
                  {{ e.isActive ? $t('account.active') : $t('account.banned') }}
                </span>
              </td>
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(e)">
                    <AppIcon name="edit" class="h-4 w-4" />
                  </button>
                  <button type="button" :class="['btn-ghost px-2', e.isActive ? 'text-danger' : '']" @click="toggleActive(e)">
                    {{ e.isActive ? $t('account.ban') : $t('account.unban') }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? $t('employees.edit') : $t('employees.add')" size="sm">
      <form id="employee-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
          <input v-model.trim="form.fullName" class="input-field" required maxlength="150" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('employees.position') }}</span>
          <input v-model.trim="form.position" class="input-field" maxlength="100" :placeholder="$t('employees.position_hint')" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
          <input v-model.trim="form.phone" class="input-field tnum" maxlength="20" >
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="employee-form" class="btn-primary" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminRepository, type EmployeeRecord } from '../../infrastructure/api/AdminRepository';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const employees = ref<EmployeeRecord[]>([]);
const search = ref('');
const showInactive = ref(false);
const loading = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return employees.value.filter((e) =>
    (showInactive.value || e.isActive)
    && (!q || `${e.fullName} ${e.position ?? ''} ${e.phone ?? ''} ${e.user?.username ?? ''}`.toLowerCase().includes(q)));
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    employees.value = await adminRepository.getEmployees(true);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const editorOpen = ref(false);
const editing = ref<EmployeeRecord | null>(null);
const saving = ref(false);
const formError = ref('');
const form = reactive({ fullName: '', position: '', phone: '' });

const openEditor = (e: EmployeeRecord | null) => {
  editing.value = e;
  Object.assign(form, { fullName: e?.fullName ?? '', position: e?.position ?? '', phone: e?.phone ?? '' });
  formError.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const payload = {
      fullName: form.fullName,
      position: form.position || null,
      phone: form.phone || null,
    };
    if (editing.value) {
      await adminRepository.updateEmployee(editing.value.employeeId, payload);
    } else {
      await adminRepository.createEmployee(payload);
    }
    editorOpen.value = false;
    void load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const toggleActive = async (e: EmployeeRecord) => {
  const ok = await dialog.confirm({
    message: t(e.isActive ? 'employees.deactivate_confirm' : 'employees.activate_confirm', { name: e.fullName }),
    tone: e.isActive ? 'danger' : 'primary',
    onConfirm: () => adminRepository.updateEmployee(e.employeeId, { isActive: !e.isActive }),
  });
  if (ok) void load();
};

onMounted(load);
</script>
