<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and role filter on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="search" :placeholder="$t('staff.search_placeholder')" @clear="search = ''" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="roleFilter" class="input-field w-auto shrink-0" :aria-label="$t('staff.role')">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="r in ACCOUNT_ROLES" :key="r" :value="r">{{ $t(`role.${r}`) }}</option>
          </select>
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('staff.add') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('auth.username') }}</th>
              <th>{{ $t('auth.full_name') }}</th>
              <th>{{ $t('staff.role') }}</th>
              <th>{{ $t('product_page.shop') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th>{{ $t('staff.last_login') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(u, i) in filtered" :key="u.userId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="font-semibold">{{ u.username }}</td>
              <td>{{ u.fullName ?? '—' }}</td>
              <td>
                <span :class="u.role === 'admin' ? 'badge-info' : 'badge-neutral'">{{ $t(`role.${u.role}`) }}</span>
              </td>
              <td>
                <div v-if="(u as any).shops?.length" class="flex flex-wrap items-center gap-1">
                  <span v-for="s in (u as any).shops" :key="s.shopId" class="badge-warning">{{ s.name }} ({{ s.role }})</span>
                </div>
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td class="tnum">{{ u.phone ?? '—' }}</td>
              <td class="text-xs text-ink-muted tnum">{{ u.lastLogin ? f.dateTime(u.lastLogin) : '—' }}</td>
              <td><span :class="u.isActive ? 'badge-success' : 'badge-danger'">{{ u.isActive ? $t('account.active') : $t('account.banned') }}</span></td>
              <!-- Fixed-width ban slot (kept empty on your own row) so the edit icons line up -->
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(u)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  <!-- Lost phone and recovery codes: two-step sign-in off, every device signed out -->
                  <button v-if="u.userId !== authStore.user?.userId" type="button" class="btn-ghost px-2" :aria-label="$t('security.reset_2fa')" :title="$t('security.reset_2fa')" @click="resetTwoFactor(u)"><AppIcon name="shield" class="h-4 w-4" /></button>
                  <button v-if="u.userId !== authStore.user?.userId" type="button" :class="['btn-ghost px-2 w-20', u.isActive ? 'text-danger' : '']" @click="toggleBan(u)">
                    {{ u.isActive ? $t('account.ban') : $t('account.unban') }}
                  </button>
                  <span v-else class="w-20" aria-hidden="true" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.username : $t('staff.add')" size="sm">
      <form id="staff-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label v-if="!editing" class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('staff.select_employee') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
          <select v-model="form.employeeId" class="input-field">
            <option :value="null">{{ $t('common.direct_account_no_employee') }}</option>
            <option v-for="emp in availableEmployees" :key="emp.employeeId" :value="emp.employeeId">
              {{ emp.fullName }}{{ emp.position ? ` (${emp.position})` : '' }}{{ emp.phone ? ` · ${emp.phone}` : '' }}
            </option>
          </select>
        </label>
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
            <option v-for="r in ACCOUNT_ROLES" :key="r" :value="r">{{ $t(`role.${r}`) }}</option>
          </select>
        </label>
        <template v-if="editing || !form.employeeId">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
            <input v-model.trim="form.fullName" class="input-field" maxlength="150" >
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
            <PhoneInput v-model="form.phone" />
          </label>
        </template>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="staff-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { adminRepository, type AvailableEmployee } from '../../infrastructure/api/AdminRepository';
import { STAFF_ROLES, type Account, type Role } from '../../domain/models/User';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { securityRepository } from '../../infrastructure/api/SecurityRepository';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const staff = ref<Account[]>([]);
const search = ref('');
const ACCOUNT_ROLES: Role[] = [...STAFF_ROLES, 'customer'];
const roleQuery = useRoute().query.role as Role;
const roleFilter = ref<Role | ''>(ACCOUNT_ROLES.includes(roleQuery) ? roleQuery : '');
const loading = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return staff.value.filter((u) =>
    (!roleFilter.value || u.role === roleFilter.value)
    && (!q || `${u.username} ${u.fullName ?? ''} ${u.phone ?? ''}`.toLowerCase().includes(q)));
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    staff.value = await adminRepository.getStaff();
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
const availableEmployees = ref<AvailableEmployee[]>([]);
const loadingAvailable = ref(false);
const form = reactive({ employeeId: null as number | null, username: '', password: '', role: 'employee' as Role, fullName: '', phone: '' });

const openEditor = async (u: Account | null) => {
  editing.value = u;
  Object.assign(form, { employeeId: null, username: u?.username ?? '', password: '', role: u?.role ?? 'employee', fullName: u?.fullName ?? '', phone: u?.phone ?? '' });
  formError.value = '';
  editorOpen.value = true;
  if (!u) {
    loadingAvailable.value = true;
    try {
      availableEmployees.value = await adminRepository.getAvailableEmployees();
    } catch {
      availableEmployees.value = [];
    } finally {
      loadingAvailable.value = false;
    }
  }
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    if (editing.value) {
      const common = { fullName: form.fullName || undefined, phone: form.phone || undefined };
      await adminRepository.updateStaff(editing.value.userId, { ...common, role: form.role, password: form.password || undefined });
    } else {
      await adminRepository.createStaff({
        employeeId: form.employeeId ?? undefined,
        username: form.username,
        password: form.password,
        role: form.role,
        ...(form.fullName ? { fullName: form.fullName } : {}),
        ...(form.phone ? { phone: form.phone } : {}),
      } as any);
    }
    editorOpen.value = false;
    void load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const resetTwoFactor = async (u: Account) => {
  const ok = await dialog.confirm({
    message: t('security.reset_2fa_confirm', { name: u.fullName || u.username }),
    tone: 'danger',
    confirmLabel: t('security.reset_2fa'),
    onConfirm: () => securityRepository.resetTwoFactor(u.userId),
  });
  if (ok) void dialog.success(t('security.reset_done'));
};

const toggleBan = async (u: Account) => {
  const ok = await dialog.confirm({
    message: t(u.isActive ? 'account.ban_confirm' : 'account.unban_confirm', { name: u.username }),
    tone: u.isActive ? 'danger' : 'primary',
    onConfirm: () => adminRepository.setUserActive(u.userId, !u.isActive),
  });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['staff'], () => void load());
</script>
