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
              <th>{{ isEn ? 'Position' : 'ຕຳແໜ່ງ' }}</th>
              <th>{{ isEn ? 'Responsibilities' : 'ໜ້າທີ່ຮັບຜິດຊອບ' }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th class="text-right">{{ isEn ? 'Base salary' : 'ເງິນເດືອນພື້ນຖານ' }}</th>
              <th>{{ isEn ? 'Start date' : 'ວັນທີເລີ່ມວຽກ' }}</th>
              <th>{{ $t('employees.user_account') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in filtered" :key="e.employeeId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td>
                <div class="font-semibold text-ink">{{ isEn && e.fullNameEn ? e.fullNameEn : e.fullName }}</div>
                <div v-if="e.gender || (!isEn && e.fullNameEn) || (isEn && e.fullNameEn && e.fullName)" class="text-xs text-ink-muted">
                  {{ [isEn ? (e.fullNameEn ? e.fullName : '') : e.fullNameEn, genderLabel(e.gender)].filter(Boolean).join(' · ') }}
                </div>
              </td>
              <td>
                <span v-if="e.position" class="badge-info">{{ positionLabel(e.position) }}</span>
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td class="max-w-[14rem] truncate text-ink-muted" :title="e.duty || ''">{{ e.duty || '—' }}</td>
              <td>
                <div class="tnum">{{ e.phone || '—' }}</div>
                <div v-if="e.email" class="text-xs text-ink-subtle truncate">{{ e.email }}</div>
              </td>
              <td class="text-right tnum font-semibold">{{ e.baseSalary ? f.money(e.baseSalary) : '—' }}</td>
              <td class="tnum text-ink-muted">{{ e.hiredAt ? f.date(e.hiredAt) : '—' }}</td>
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
                    <AppIcon :name="e.isActive ? 'close' : 'check'" class="h-4 w-4" />{{ e.isActive ? $t('account.ban') : $t('account.unban') }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? $t('employees.edit') : $t('employees.add')" size="lg">
      <form id="employee-form" class="flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto px-1 pr-2" @submit.prevent="save">
        <!-- Section 1: ຂໍ້ມູນສ່ວນຕົວ -->
        <div class="flex items-center gap-2 pt-0.5 text-ink">
          <AppIcon name="user" class="h-4 w-4 text-primary" />
          <span class="text-xs font-bold uppercase tracking-wider">{{ isEn ? 'Personal Information' : 'ຂໍ້ມູນສ່ວນຕົວພະນັກງານ' }}</span>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Full name (Lao)' : 'ຊື່ ແລະ ນາມສະກຸນ (ພາສາລາວ)' }} <span class="text-danger">*</span></span>
            <input v-model.trim="form.fullName" class="input-field" required maxlength="150" :placeholder="isEn ? 'e.g. ນາງ ມະນີວັນ ສີສຸວັນ' : 'ເຊັ່ນ ນາງ ມະນີວັນ ສີສຸວັນ'">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Full name (English)' : 'ຊື່ ແລະ ນາມສະກຸນ (ພາສາອັງກິດ)' }}</span>
            <input v-model.trim="form.fullNameEn" class="input-field" maxlength="150" lang="en" placeholder="e.g. Manivanh Sisouvanh">
          </label>
        </div>

        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Gender' : 'ເພດ' }}</span>
            <select v-model="form.gender" class="input-field">
              <option value="">— {{ isEn ? 'Select gender' : 'ເລືອກເພດ' }} —</option>
              <option value="female">{{ isEn ? 'Female' : 'ຍິງ' }}</option>
              <option value="male">{{ isEn ? 'Male' : 'ຊາຍ' }}</option>
              <option value="other">{{ isEn ? 'Other' : 'ອື່ນໆ' }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
            <PhoneInput v-model="form.phone" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.email') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="form.email" type="email" class="input-field" maxlength="150" placeholder="staff@example.com">
          </label>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'ID Document Type' : 'ປະເພດເອກະສານຢັ້ງຢືນ' }}</span>
            <select v-model="form.idDocType" class="input-field">
              <option value="id_card">{{ isEn ? 'National ID Card' : 'ບັດປະຈຳຕົວ' }}</option>
              <option value="family_book">{{ isEn ? 'Family Book' : 'ປຶ້ມສຳມະໂນຄົວ' }}</option>
              <option value="passport">{{ isEn ? 'Passport' : 'ໜັງສືຜ່ານແດນ (Passport)' }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ idDocNumberLabel }}</span>
            <input
              v-model.trim="form.idDocNumber"
              class="input-field font-mono"
              maxlength="50"
              :placeholder="idDocNumberPlaceholder"
            >
          </label>
        </div>

        <!-- Current Address: Province, District, Village -->
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('address.province') }}</span>
            <select
              :value="form.province"
              class="input-field"
              @change="pickProvince(($event.target as HTMLSelectElement).value)"
            >
              <option value="">— {{ $t('address.province') }} —</option>
              <option v-for="p in provinces" :key="p.provinceId" :value="p.nameLo">{{ addrLabel(p) }}</option>
            </select>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('address.district') }}</span>
            <select
              v-model="form.district"
              :disabled="!form.province"
              class="input-field disabled:opacity-60"
            >
              <option value="">— {{ $t('address.district') }} —</option>
              <option v-for="d in districts" :key="d.districtId" :value="d.nameLo">{{ addrLabel(d) }}</option>
            </select>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('address.village') }}</span>
            <input
              v-model.trim="form.village"
              class="input-field"
              maxlength="100"
              :placeholder="$t('address.village')"
            >
          </label>
        </div>

        <!-- Section 2: ຕຳແໜ່ງ, ໜ້າທີ່ຮັບຜິດຊອບ ແລະ ເງິນເດືອນ -->
        <div class="flex items-center gap-2 pt-2 text-ink">
          <AppIcon name="shield" class="h-4 w-4 text-primary" />
          <span class="text-xs font-bold uppercase tracking-wider">{{ isEn ? 'Position, Responsibilities & Employment' : 'ຕຳແໜ່ງ, ໜ້າທີ່ຮັບຜິດຊອບ ແລະ ການຈ້າງງານ' }}</span>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Position' : 'ຕຳແໜ່ງ' }}</span>
            <select v-model="form.position" class="input-field">
              <option value="">— {{ isEn ? 'Select position' : 'ເລືອກຕຳແໜ່ງ' }} —</option>
              <option v-for="pos in POSITIONS" :key="pos.value" :value="pos.value">{{ isEn ? pos.en : pos.lo }}</option>
              <option v-if="form.position && !POSITIONS.some((p) => p.value === form.position)" :value="form.position">{{ form.position }}</option>
            </select>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Start date' : 'ວັນທີເລີ່ມວຽກ' }}</span>
            <input v-model="form.hiredAt" type="date" class="input-field tnum">
          </label>
        </div>

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ isEn ? 'Responsibilities' : 'ໜ້າທີ່ຮັບຜິດຊອບ' }}</span>
          <input
            v-model.trim="form.duty"
            class="input-field"
            maxlength="255"
            :placeholder="isEn ? 'e.g. POS checkout, verify payment slips, customer chat, stock counting' : 'ເຊັ່ນ: ຂາຍໜ້າຮ້ານ, ກວດສະລິບໂອນເງິນ, ຕອບແຊັດລູກຄ້າ, ນັບສະຕັອກສິນຄ້າ'"
          >
        </label>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="text-sm font-semibold">{{ isEn ? 'Base salary (₭)' : 'ເງິນເດືອນພື້ນຖານ (₭)' }}</span>
              <span v-if="form.baseSalary" class="text-xs font-bold text-primary tnum">{{ f.money(form.baseSalary) }}</span>
            </div>
            <input v-model.number="form.baseSalary" type="number" min="0" step="1000" class="input-field tnum" placeholder="0">
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ isEn ? 'Salary bank account' : 'ບັນຊີທະນາຄານຮັບເງິນເດືອນ' }}</span>
            <input v-model.trim="form.bankAccount" class="input-field" maxlength="150" :placeholder="isEn ? 'e.g. BCEL One · 160-12-00-xxxxx' : 'ເຊັ່ນ BCEL One · 160-12-00-xxxxx'">
          </label>
        </div>

        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="employee-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminRepository, type EmployeeRecord } from '../../infrastructure/api/AdminRepository';
import { useAddressLists } from '../../composables/useAddressLists';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const POSITIONS = [
  { value: 'ຜູ້ຈັດການຮ້ານ', lo: 'ຜູ້ຈັດການຮ້ານ', en: 'Shop Manager' },
  { value: 'ຫົວໜ້າທີມຂາຍ', lo: 'ຫົວໜ້າທີມຂາຍ', en: 'Sales Team Lead' },
  { value: 'ພະນັກງານຂາຍ', lo: 'ພະນັກງານຂາຍ', en: 'Sales Staff' },
  { value: 'ແຄັດເຊຍ (POS)', lo: 'ແຄັດເຊຍ (POS)', en: 'Cashier (POS)' },
  { value: 'ພະນັກງານແພັກເຄື່ອງ', lo: 'ພະນັກງານແພັກເຄື່ອງ', en: 'Packing Staff' },
  { value: 'ຄັງສິນຄ້າ / ສະຕັອກ', lo: 'ຄັງສິນຄ້າ / ສະຕັອກ', en: 'Warehouse / Stock' },
  { value: 'ແອັດມິນຕອບແຊັດ', lo: 'ແອັດມິນຕອບແຊັດ', en: 'Chat Admin' },
  { value: 'ບັນຊີ / ການເງິນ', lo: 'ບັນຊີ / ການເງິນ', en: 'Accounting / Finance' },
  { value: 'ພະນັກງານຈັດສົ່ງ', lo: 'ພະນັກງານຈັດສົ່ງ', en: 'Delivery Staff' },
];

const { t, locale } = useI18n();
const isEn = computed(() => locale.value === 'en');
const f = useFormat();
const dialog = useDialog();
const employees = ref<EmployeeRecord[]>([]);
const search = ref('');
const showInactive = ref(false);
const loading = ref(false);
const error = ref('');

const genderLabel = (g?: string | null) => {
  if (g === 'female') return isEn.value ? 'Female' : 'ຍິງ';
  if (g === 'male') return isEn.value ? 'Male' : 'ຊາຍ';
  if (g === 'other') return isEn.value ? 'Other' : 'ອື່ນໆ';
  return '';
};

const positionLabel = (pos?: string | null) => {
  if (!pos) return '';
  const match = POSITIONS.find((p) => p.value === pos);
  if (!match) return pos;
  return isEn.value ? match.en : match.lo;
};

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return employees.value.filter((e) =>
    (showInactive.value || e.isActive)
    && (!q || `${e.fullName} ${e.fullNameEn ?? ''} ${e.position ?? ''} ${e.duty ?? ''} ${e.phone ?? ''} ${e.email ?? ''} ${e.user?.username ?? ''}`.toLowerCase().includes(q)));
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
const form = reactive({
  fullName: '',
  fullNameEn: '',
  gender: '',
  phone: '',
  email: '',
  position: '',
  duty: '',
  baseSalary: 0,
  hiredAt: '',
  idDocType: 'id_card' as 'id_card' | 'family_book' | 'passport',
  idDocNumber: '',
  bankAccount: '',
  province: '',
  district: '',
  village: '',
  detail: '',
  address: '',
});

const idDocNumberLabel = computed(() => {
  if (form.idDocType === 'family_book') return isEn.value ? 'Family Book No.' : 'ເລກປຶ້ມສຳມະໂນຄົວ';
  if (form.idDocType === 'passport') return isEn.value ? 'Passport No.' : 'ເລກໜັງສືຜ່ານແດນ (Passport)';
  return isEn.value ? 'National ID Card No.' : 'ເລກບັດປະຈຳຕົວ';
});

const idDocNumberPlaceholder = computed(() => {
  if (form.idDocType === 'family_book') return isEn.value ? 'Enter family book number' : 'ປ້ອນເລກປຶ້ມສຳມະໂນຄົວ';
  if (form.idDocType === 'passport') return isEn.value ? 'Enter passport number' : 'ປ້ອນເລກພາສປອດ';
  return isEn.value ? 'Enter national ID card number' : 'ປ້ອນເລກບັດປະຈຳຕົວ';
});

const parseStoredIdDoc = (raw?: string | null): { type: 'id_card' | 'family_book' | 'passport'; num: string } => {
  const s = (raw ?? '').trim();
  if (!s) return { type: 'id_card', num: '' };
  if (s.startsWith('family_book:')) return { type: 'family_book', num: s.slice('family_book:'.length).trim() };
  if (s.startsWith('passport:')) return { type: 'passport', num: s.slice('passport:'.length).trim() };
  if (s.startsWith('id_card:')) return { type: 'id_card', num: s.slice('id_card:'.length).trim() };
  return { type: 'id_card', num: s };
};

const { provinces, districts, label: addrLabel, load: loadProvinces, pickProvince } = useAddressLists(form);

const openEditor = (e: EmployeeRecord | null) => {
  editing.value = e;
  const parsedDoc = parseStoredIdDoc(e?.idCardNo);
  Object.assign(form, {
    fullName: e?.fullName ?? '',
    fullNameEn: e?.fullNameEn ?? '',
    gender: e?.gender ?? '',
    phone: e?.phone ?? '',
    email: e?.email ?? '',
    position: e?.position ?? '',
    duty: e?.duty ?? '',
    baseSalary: e?.baseSalary ?? 0,
    hiredAt: e?.hiredAt ?? '',
    idDocType: parsedDoc.type,
    idDocNumber: parsedDoc.num,
    bankAccount: e?.bankAccount ?? '',
    province: e?.province ?? '',
    district: e?.district ?? '',
    village: e?.village ?? '',
    address: e?.address ?? '',
  });
  formError.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const payload = {
      fullName: form.fullName,
      fullNameEn: form.fullNameEn || null,
      gender: form.gender || null,
      phone: form.phone || null,
      email: form.email || null,
      position: form.position || null,
      duty: form.duty || null,
      baseSalary: form.baseSalary ? Number(form.baseSalary) : null,
      hiredAt: form.hiredAt || null,
      idCardNo: form.idDocNumber ? `${form.idDocType}:${form.idDocNumber}` : null,
      bankAccount: form.bankAccount || null,
      province: form.province || null,
      district: form.district || null,
      village: form.village || null,
      address: [form.village, form.district, form.province].filter(Boolean).join(', ') || null,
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

onMounted(() => {
  void load();
  void loadProvinces().catch(() => {});
});
</script>
