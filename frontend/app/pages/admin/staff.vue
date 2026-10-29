<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.staff')" :subtitle="$t('staff.subtitle')">
      <SearchInput v-model="search" :placeholder="$t('staff.search_placeholder')" @clear="search = ''" />
      <button type="button" class="btn-primary" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('staff.add') }}</button>
    </PageHeader>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th>{{ $t('auth.username') }}</th>
              <th>{{ $t('auth.full_name') }}</th>
              <th>{{ $t('staff.role') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th>{{ $t('staff.last_login') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in filtered" :key="u.userId">
              <td class="font-semibold">{{ u.username }}</td>
              <td>{{ u.fullName ?? '—' }}</td>
              <td><span :class="u.role === 'admin' ? 'badge-info' : 'badge-neutral'">{{ $t(`role.${u.role}`) }}</span></td>
              <td class="tnum text-sm">{{ u.phone ?? '—' }}</td>
              <td class="text-xs text-ink-muted tnum">{{ u.lastLogin ? f.dateTime(u.lastLogin) : '—' }}</td>
              <td><span :class="u.isActive ? 'badge-success' : 'badge-danger'">{{ u.isActive ? $t('account.active') : $t('account.banned') }}</span></td>
              <td class="text-right whitespace-nowrap">
                <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(u)"><AppIcon name="edit" class="h-4 w-4" /></button>
                <button v-if="u.userId !== authStore.user?.userId" type="button" :class="['btn-ghost px-2', u.isActive ? 'text-danger' : '']" @click="toggleBan(u)">
                  {{ u.isActive ? $t('account.ban') : $t('account.unban') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.username : $t('staff.add')" size="sm">
      <form id="staff-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label v-if="!editing" class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.username') }}</span>
          <input v-model.trim="form.username" class="input-field" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_.\-]+" autocomplete="off" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ editing ? $t('customer.new_password') : $t('auth.password') }}</span>
          <input v-model="form.password" type="password" class="input-field" :required="!editing" minlength="6" maxlength="100" autocomplete="new-password" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('staff.role') }}</span>
          <select v-model="form.role" class="input-field" :disabled="editing?.userId === authStore.user?.userId">
            <option v-for="r in STAFF_ROLES" :key="r" :value="r">{{ $t(`role.${r}`) }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
          <input v-model.trim="form.fullName" class="input-field" maxlength="150" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
          <input v-model.trim="form.phone" class="input-field tnum" maxlength="20" >
        </label>
        <p v-if="formError" role="alert" class="text-sm text-danger">{{ formError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="staff-form" class="btn-primary" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { backOfficeRepository } from '../../infrastructure/api/BackOfficeRepository';
import { STAFF_ROLES, type Account, type Role } from '../../domain/models/User';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const staff = ref<Account[]>([]);
const search = ref('');
const loading = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return q ? staff.value.filter((u) => `${u.username} ${u.fullName ?? ''} ${u.phone ?? ''}`.toLowerCase().includes(q)) : staff.value;
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    staff.value = await backOfficeRepository.getStaff();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const editorOpen = ref(false);
const editing = ref<Account | null>(null);
const saving = ref(false);
const formError = ref('');
const form = reactive({ username: '', password: '', role: 'employee' as Role, fullName: '', phone: '' });

const openEditor = (u: Account | null) => {
  editing.value = u;
  Object.assign(form, { username: u?.username ?? '', password: '', role: u?.role ?? 'employee', fullName: u?.fullName ?? '', phone: u?.phone ?? '' });
  formError.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const common = { fullName: form.fullName || undefined, phone: form.phone || undefined };
    if (editing.value) {
      await backOfficeRepository.updateStaff(editing.value.userId, { ...common, role: form.role, password: form.password || undefined });
    } else {
      await backOfficeRepository.createStaff({ ...common, username: form.username, password: form.password, role: form.role });
    }
    editorOpen.value = false;
    void load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const toggleBan = async (u: Account) => {
  const ok = await dialog.confirm({
    message: t(u.isActive ? 'account.ban_confirm' : 'account.unban_confirm', { name: u.username }),
    tone: u.isActive ? 'danger' : 'primary',
    onConfirm: () => backOfficeRepository.setUserActive(u.userId, !u.isActive),
  });
  if (ok) void load();
};

onMounted(load);
</script>
