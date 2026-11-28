<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-ink">🏪 ຈັດການຮ້ານຄ້າທັງໝົດ / Platform Shops</h1>
        <p class="text-xs text-ink-muted mt-0.5">ກວດສອບຍອດຂາຍ, ຕັ້ງຄ່າຄອມມິດຊັນ ແລະ ຈັດການທີມງານຂອງແຕ່ລະຮ້ານ</p>
      </div>
      <NuxtLink to="/sell" class="btn-primary text-sm">+ ສ້າງຮ້ານຄ້າໃໝ່</NuxtLink>
    </div>

    <!-- Pending Approval Banner -->
    <div v-if="pendingShops.length" class="rounded-lg border border-warning-line bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-2">
      <span class="font-semibold text-warning">&#x23F3; ຮ້ານລໍຖ້າອະນຸມັດ: {{ pendingShops.length }} ຮ້ານ</span>
      <button type="button" class="btn-secondary text-sm" @click="showPending = !showPending">
        {{ showPending ? 'ປິດ' : 'ເບິ່ງ / ອະນຸມັດ' }}
      </button>
    </div>
    <div v-if="showPending && pendingShops.length" class="panel overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="border-b border-line bg-surface-2 text-left text-xs text-ink-muted">
          <tr>
            <th class="px-4 py-3">ຮ້ານຄ້າ</th>
            <th class="px-4 py-3">ເບີໂທ</th>
            <th class="px-4 py-3">ID</th>
            <th class="px-4 py-3 text-right">ຈັດການ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="s in pendingShops" :key="s.shopId" class="hover:bg-surface-2/60">
            <td class="px-4 py-3">
              <p class="font-semibold">{{ s.name }}</p>
              <p class="text-xs text-ink-muted">@{{ s.slug }}</p>
            </td>
            <td class="px-4 py-3 text-ink-muted">{{ s.phone || '—' }}</td>
            <td class="px-4 py-3 text-ink-muted tnum">{{ s.shopId }}</td>
            <td class="px-4 py-3 text-right">
              <button type="button" class="btn-primary text-xs px-3" :disabled="approvingId === s.shopId" @click="approveShop(s.shopId)">
                {{ approvingId === s.shopId ? '...' : $t('shop_approval.approve') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
      <div class="panel p-4">
        <p class="text-xs text-ink-muted">ຮ້ານຄ້າທັງໝົດ</p>
        <p class="text-xl font-bold text-ink tnum mt-1">{{ shops.length }} <span class="text-xs font-normal text-success">({{ shops.filter((s) => s.isActive).length }} ເປີດ)</span></p>
      </div>
      <div class="panel p-4">
        <p class="text-xs text-ink-muted">ຍອດຂາຍລວມທຸກຮ້ານ</p>
        <p class="text-xl font-bold text-primary-ink tnum mt-1">{{ f.money(totalGrossSales) }}</p>
      </div>
      <div class="panel p-4">
        <p class="text-xs text-ink-muted">ຄ່າຄອມມິດຊັນ Platform</p>
        <p class="text-xl font-bold text-ink tnum mt-1">{{ f.money(totalCommission) }}</p>
      </div>
      <div class="panel p-4 col-span-2 lg:col-span-2">
        <p class="text-xs text-ink-muted">ຍອດສຸດທິໂອນໃຫ້ຮ້ານຄ້າ (ຫຼັງຫັກຄອມມິດຊັນ)</p>
        <p class="text-xl font-bold text-success tnum mt-1">{{ f.money(totalNetPayout) }}</p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />

    <div v-else class="panel overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="border-b border-line bg-surface-2 text-left text-xs text-ink-muted">
          <tr>
            <th class="px-4 py-3">ຮ້ານຄ້າ</th>
            <th class="px-4 py-3">ສະຖານະ</th>
            <th class="px-4 py-3">ບັນຊີຮັບເງິນຮ້ານ</th>
            <th class="px-4 py-3 text-right">ອໍເດີ້</th>
            <th class="px-4 py-3 text-right">ຍອດຂາຍ</th>
            <th class="px-4 py-3 text-right">ຄອມມິດຊັນ (%)</th>
            <th class="px-4 py-3 text-right">ຄ່າທຳນຽມ Platform</th>
            <th class="px-4 py-3 text-right">ຍອດໂອນໃຫ້ຮ້ານ (ສຸດທິ)</th>
            <th class="px-4 py-3 text-right">ຈັດການ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="s in shops" :key="s.shopId" class="hover:bg-surface-2/60">
            <td class="px-4 py-3">
              <p class="font-semibold text-ink">{{ s.name }}</p>
              <p class="text-xs text-ink-muted">@{{ s.slug }} · {{ s.phone || '—' }} · {{ s.memberCount }} ສະມາຊິກ</p>
            </td>
            <td class="px-4 py-3">
              <span :class="s.isActive ? 'badge-success' : 'badge-neutral'">
                {{ s.isActive ? 'ເປີດຂາຍ' : 'ປິດຊົ່ວຄາວ' }}
              </span>
            </td>
            <td class="px-4 py-3 text-xs">
              <template v-if="payoutText(s)">
                <p class="font-semibold text-ink">{{ payoutText(s)?.bank }}</p>
                <p class="font-mono text-ink-muted tnum">{{ payoutText(s)?.account }}</p>
              </template>
              <span v-else class="text-ink-subtle">ຍັງບໍ່ລະບຸ</span>
            </td>
            <td class="px-4 py-3 text-right tnum">{{ s.orderCount }}</td>
            <td class="px-4 py-3 text-right tnum font-medium">{{ f.money(s.grossSales) }}</td>
            <td class="px-4 py-3 text-right tnum">{{ s.commissionRate }}%</td>
            <td class="px-4 py-3 text-right tnum font-semibold text-primary-ink">{{ f.money(s.commissionAmount) }}</td>
            <td class="px-4 py-3 text-right tnum font-bold text-success">{{ f.money(s.grossSales - s.commissionAmount) }}</td>
            <td class="px-4 py-3 text-right whitespace-nowrap">
              <div class="inline-flex items-center gap-2">
                <button type="button" class="btn-primary px-2.5 py-1 text-xs" @click="enterShop(s)"><AppIcon name="dashboard" class="h-3.5 w-3.5" />ເຂົ້າຈັດການຮ້ານ</button>
                <NuxtLink :to="`/shop/${s.slug}`" class="btn-ghost px-2 py-1 text-xs"><AppIcon name="external" class="h-3.5 w-3.5" />ໜ້າຮ້ານ</NuxtLink>
                <button type="button" class="btn-secondary px-2.5 py-1 text-xs" @click="openEdit(s)"><AppIcon name="edit" class="h-3.5 w-3.5" />ແກ້ໄຂ</button>
                <button type="button" class="btn-secondary px-2.5 py-1 text-xs" @click="openMembers(s)"><AppIcon name="users" class="h-3.5 w-3.5" />ທີມງານ</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Edit Shop Modal -->
    <AppModal :open="!!editing" title="ແກ້ໄຂຂໍ້ມູນຮ້ານ / Commission" size="sm" @update:open="(v) => !v && (editing = null)">
      <form id="edit-shop-form" class="flex flex-col gap-3" @submit.prevent="saveEdit">
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">ຊື່ຮ້ານຄ້າ</span>
          <input v-model.trim="editForm.name" class="input-field" required maxlength="150" >
        </label>
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">ເບີໂທ</span>
          <PhoneInput v-model="editForm.phone" />
        </label>
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">ຄ່າຄອມມິດຊັນ (%)</span>
          <input v-model.number="editForm.commissionRate" type="number" min="0" max="100" step="0.1" class="input-field tnum" required >
        </label>
        <label class="flex items-center gap-2 text-sm cursor-pointer">
          <input v-model="editForm.isActive" type="checkbox" >
          <span>ເປີດໃຫ້ຂາຍ (Active)</span>
        </label>
        <FormError :message="editError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editing = null"><AppIcon name="close" class="h-4 w-4" />ຍົກເລີກ</button>
        <button type="submit" form="edit-shop-form" class="btn-primary" :disabled="savingEdit"><AppIcon name="check" class="h-4 w-4" />{{ savingEdit ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ' }}</button>
      </template>
    </AppModal>

    <!-- Members Modal -->
    <AppModal :open="!!memberShop" :title="`ທີມງານ: ${memberShop?.name ?? ''}`" size="sm" @update:open="(v) => !v && (memberShop = null)">
      <div class="flex flex-col gap-4">
        <form class="flex flex-wrap gap-2" @submit.prevent="addMember">
          <input v-model.trim="memberForm.username" placeholder="ຊື່ຜູ້ໃຊ້ (username)" class="input-field flex-1 min-w-[140px]" required >
          <select v-model="memberForm.role" class="input-field w-32">
            <option value="manager">manager</option>
            <option value="staff">staff</option>
            <option value="pack_team">pack_team</option>
            <option value="owner">owner</option>
          </select>
          <button type="submit" class="btn-primary text-sm" :disabled="addingMember">+ ເພີ່ມ</button>
        </form>
        <FormError :message="memberError" />

        <ul class="divide-y divide-line border border-line rounded-lg">
          <li v-for="m in members" :key="m.memberId" class="flex items-center justify-between px-3 py-2 text-sm">
            <div>
              <p class="font-semibold text-ink">{{ m.username }} <span class="text-xs text-ink-muted">({{ m.role }})</span></p>
              <p class="text-xs text-ink-muted">{{ m.fullName || '—' }} · {{ m.phone || '—' }}</p>
            </div>
            <button type="button" class="btn-ghost text-xs text-danger px-2 py-1" @click="removeMember(m.userId)">ລຶບອອກ</button>
          </li>
          <li v-if="!members.length" class="px-3 py-4 text-center text-xs text-ink-muted">ບໍ່ມີສະມາຊິກ</li>
        </ul>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { shopRepository, type ShopAdminSummary, type ShopMemberView } from '../../infrastructure/api/ShopRepository';
import type { ShopMemberRole } from '../../domain/models/User';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useAuthStore } from '../../application/stores/auth';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const f = useFormat();
const authStore = useAuthStore();
const shops = ref<ShopAdminSummary[]>([]);

const enterShop = (s: ShopAdminSummary) => {
  authStore.enterShopSupport({ ...s, memberRole: 'owner' });
  navigateTo('/admin');
};
const loading = ref(true);
const error = ref('');

const pendingShops = computed(() => shops.value.filter((s) => !s.isActive));
const showPending = ref(false);
const approvingId = ref<number | null>(null);

const totalGrossSales = computed(() => shops.value.reduce((t, s) => t + s.grossSales, 0));
const totalCommission = computed(() => shops.value.reduce((t, s) => t + s.commissionAmount, 0));
const totalNetPayout = computed(() => totalGrossSales.value - totalCommission.value);

const payoutText = (s: ShopAdminSummary) => {
  const pa = (s as any).payoutAccount as { bankName?: string; accountName?: string; accountNumber?: string } | null;
  if (!pa || (!pa.bankName && !pa.accountNumber)) return null;
  return {
    bank: [pa.bankName, pa.accountName].filter(Boolean).join(' · '),
    account: pa.accountNumber || '—',
  };
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    shops.value = await shopRepository.adminOverview();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const approveShop = async (shopId: number) => {
  approvingId.value = shopId;
  try {
    await shopRepository.update(shopId, { isActive: true });
    shops.value = shops.value.map((s) => s.shopId === shopId ? { ...s, isActive: true } : s);
    void useDialog().success(t('shop_approval.approve_success'));
  } catch (err) {
    void useDialog().error(getErrorMessage(err));
  } finally {
    approvingId.value = null;
  }
};

const editing = ref<ShopAdminSummary | null>(null);
const editForm = reactive({ name: '', phone: '', commissionRate: 0, isActive: true });
const editError = ref('');
const savingEdit = ref(false);

const openEdit = (s: ShopAdminSummary) => {
  editing.value = s;
  editForm.name = s.name;
  editForm.phone = s.phone ?? '';
  editForm.commissionRate = s.commissionRate;
  editForm.isActive = s.isActive;
  editError.value = '';
};

const saveEdit = async () => {
  if (!editing.value) return;
  savingEdit.value = true;
  editError.value = '';
  try {
    await shopRepository.update(editing.value.shopId, {
      name: editForm.name,
      phone: editForm.phone || null,
      commissionRate: editForm.commissionRate,
      isActive: editForm.isActive,
    });
    editing.value = null;
    await load();
  } catch (err) {
    editError.value = getErrorMessage(err);
  } finally {
    savingEdit.value = false;
  }
};

const memberShop = ref<ShopAdminSummary | null>(null);
const members = ref<ShopMemberView[]>([]);
const memberForm = reactive<{ username: string; role: ShopMemberRole }>({ username: '', role: 'staff' });
const memberError = ref('');
const addingMember = ref(false);

const openMembers = async (s: ShopAdminSummary) => {
  memberShop.value = s;
  memberError.value = '';
  members.value = await shopRepository.listMembers(s.shopId).catch(() => []);
};

const addMember = async () => {
  if (!memberShop.value) return;
  addingMember.value = true;
  memberError.value = '';
  try {
    await shopRepository.addMember(memberShop.value.shopId, { username: memberForm.username, role: memberForm.role });
    memberForm.username = '';
    members.value = await shopRepository.listMembers(memberShop.value.shopId);
    await load();
  } catch (err) {
    memberError.value = getErrorMessage(err);
  } finally {
    addingMember.value = false;
  }
};

const removeMember = async (userId: number) => {
  if (!memberShop.value) return;
  memberError.value = '';
  try {
    await shopRepository.removeMember(memberShop.value.shopId, userId);
    members.value = await shopRepository.listMembers(memberShop.value.shopId);
    await load();
  } catch (err) {
    memberError.value = getErrorMessage(err);
  }
};

onOrderActivity(() => void load());
onLiveWork(['shop', 'shop_member'], () => void load());
onMounted(load);
</script>
