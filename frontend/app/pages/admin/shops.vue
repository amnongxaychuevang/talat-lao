<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-ink">{{ $t('platform_shops.title') }}</h1>
        <p class="text-xs text-ink-muted mt-0.5">{{ $t('platform_shops.subtitle') }}</p>
      </div>
      <NuxtLink to="/sell" class="btn-primary text-sm">{{ $t('platform_shops.create_shop') }}</NuxtLink>
    </div>

    <!-- Pending Approval Banner -->
    <div v-if="pendingShops.length" class="rounded-lg border border-warning-line bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-2">
      <span class="font-semibold text-warning">{{ $t('platform_shops.pending_banner', { count: pendingShops.length }) }}</span>
      <button type="button" class="btn-secondary text-sm" @click="showPending = !showPending">
        {{ showPending ? $t('platform_shops.close') : $t('platform_shops.view_approve') }}
      </button>
    </div>
    <div v-if="showPending && pendingShops.length" class="panel overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="border-b border-line bg-surface-2 text-left text-xs text-ink-muted">
          <tr>
            <th class="px-4 py-3">{{ $t('platform_shops.col_shop') }}</th>
            <th class="px-4 py-3">{{ $t('platform_shops.col_phone') }}</th>
            <th class="px-4 py-3">{{ $t('platform_shops.col_id') }}</th>
            <th class="px-4 py-3 text-right">{{ $t('platform_shops.col_actions') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="s in pendingShops" :key="s.shopId" class="hover:bg-surface-2/60">
            <td class="px-4 py-3">
              <p class="font-semibold">{{ s.name }}</p>
              <p class="text-xs text-ink-muted">@{{ s.slug }}</p>
              <!-- A new shop opens only once the owner identity check (KYC) is approved -->
              <NuxtLink to="/admin/kyc" :class="['mt-1 inline-block', s.kycStatus ? KYC_STATUS_TONE[s.kycStatus] : 'badge-neutral']">{{ s.kycStatus ? $t('kyc.status_' + s.kycStatus) : $t('kyc.not_sent') }}</NuxtLink>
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
        <p class="text-xs text-ink-muted">{{ $t('platform_shops.total_shops') }}</p>
        <p class="text-xl font-bold text-ink tnum mt-1">{{ shops.length }} <span class="text-xs font-normal text-success">{{ $t('platform_shops.active_count', { count: shops.filter((s) => s.isActive).length }) }}</span></p>
      </div>
      <div class="panel p-4">
        <p class="text-xs text-ink-muted">{{ $t('platform_shops.total_gross_sales') }}</p>
        <p class="text-xl font-bold text-primary-ink tnum mt-1">{{ f.money(totalGrossSales) }}</p>
      </div>
      <div class="panel p-4">
        <p class="text-xs text-ink-muted">{{ $t('platform_shops.total_commission') }}</p>
        <p class="text-xl font-bold text-ink tnum mt-1">{{ f.money(totalCommission) }}</p>
      </div>
      <div class="panel p-4 col-span-2 lg:col-span-2">
        <p class="text-xs text-ink-muted">{{ $t('platform_shops.total_net_payout') }}</p>
        <p class="text-xl font-bold text-success tnum mt-1">{{ f.money(totalNetPayout) }}</p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />

    <div v-else class="panel overflow-x-auto">
      <table class="data-table w-full min-w-max text-sm">
        <thead class="border-b border-line bg-surface-2 text-left text-xs text-ink-muted">
          <tr>
            <th class="px-3.5 py-3 w-10 whitespace-nowrap">#</th>
            <th class="px-3.5 py-3 whitespace-nowrap">{{ $t('platform_shops.col_shop') }}</th>
            <th class="px-3.5 py-3 whitespace-nowrap">{{ $t('platform_shops.col_link') }}</th>
            <th class="px-3.5 py-3 whitespace-nowrap">{{ $t('platform_shops.col_phone') }}</th>
            <th class="px-3.5 py-3 text-center whitespace-nowrap">{{ $t('platform_shops.col_members') }}</th>
            <th class="px-3.5 py-3 whitespace-nowrap">{{ $t('platform_shops.col_status') }}</th>
            <th class="px-3.5 py-3 whitespace-nowrap">{{ $t('platform_shops.col_payout_account') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_orders') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_sales') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_commission_rate') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_platform_fee') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_net_payout') }}</th>
            <th class="px-3.5 py-3 text-right whitespace-nowrap">{{ $t('platform_shops.col_actions') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="(s, idx) in shops" :key="s.shopId" class="hover:bg-surface-2/60">
            <td class="px-3.5 py-3 tnum text-ink-subtle whitespace-nowrap">{{ idx + 1 }}</td>
            <td class="px-3.5 py-3 font-semibold text-ink whitespace-nowrap">{{ s.name }}</td>
            <td class="px-3.5 py-3 font-mono text-xs text-ink-muted whitespace-nowrap">/shop/{{ s.slug }}</td>
            <td class="px-3.5 py-3 tnum text-ink-muted whitespace-nowrap">{{ s.phone || '—' }}</td>
            <td class="px-3.5 py-3 text-center tnum whitespace-nowrap">
              <span class="badge-neutral">{{ $t('platform_shops.members_count', { count: s.memberCount }) }}</span>
            </td>
            <td class="px-3.5 py-3 whitespace-nowrap">
              <span :class="s.isActive ? 'badge-success' : 'badge-neutral'">
                {{ s.isActive ? $t('platform_shops.status_active') : $t('platform_shops.status_inactive') }}
              </span>
            </td>
            <td class="px-3.5 py-3 text-xs whitespace-nowrap">
              <template v-if="payoutText(s)">
                <p class="font-semibold text-ink">{{ payoutText(s)?.bank }}</p>
                <p class="font-mono text-ink-muted tnum">{{ payoutText(s)?.account }}</p>
              </template>
              <span v-else class="text-ink-subtle">{{ $t('platform_shops.not_specified') }}</span>
            </td>
            <td class="px-3.5 py-3 text-right tnum whitespace-nowrap">{{ s.orderCount }}</td>
            <td class="px-3.5 py-3 text-right tnum font-medium whitespace-nowrap">{{ f.money(s.grossSales) }}</td>
            <td class="px-3.5 py-3 text-right tnum whitespace-nowrap">{{ s.commissionRate }}%</td>
            <td class="px-3.5 py-3 text-right tnum font-semibold text-primary-ink whitespace-nowrap">{{ f.money(s.commissionAmount) }}</td>
            <td class="px-3.5 py-3 text-right tnum font-bold text-success whitespace-nowrap">{{ f.money(s.grossSales - s.commissionAmount) }}</td>
            <td class="px-3.5 py-3 text-right whitespace-nowrap">
              <div class="inline-flex items-center justify-end gap-1">
                <button
                  type="button"
                  class="btn-primary w-8 h-8 p-0 justify-center"
                  :title="$t('platform_shops.btn_enter_shop')"
                  :aria-label="$t('platform_shops.btn_enter_shop')"
                  @click="enterShop(s)"
                >
                  <AppIcon name="dashboard" class="h-4 w-4" />
                </button>
                <NuxtLink
                  :to="`/shop/${s.slug}`"
                  class="btn-ghost w-8 h-8 p-0 justify-center"
                  :title="$t('platform_shops.btn_view_shop')"
                  :aria-label="$t('platform_shops.btn_view_shop')"
                >
                  <AppIcon name="external" class="h-4 w-4" />
                </NuxtLink>
                <button
                  type="button"
                  class="btn-ghost w-8 h-8 p-0 justify-center"
                  :title="$t('platform_shops.btn_edit_shop')"
                  :aria-label="$t('platform_shops.btn_edit_shop')"
                  @click="openEdit(s)"
                >
                  <AppIcon name="edit" class="h-4 w-4" />
                </button>
                <button
                  type="button"
                  class="btn-ghost w-8 h-8 p-0 justify-center"
                  :title="$t('platform_shops.btn_manage_members')"
                  :aria-label="$t('platform_shops.btn_manage_members')"
                  @click="openMembers(s)"
                >
                  <AppIcon name="users" class="h-4 w-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Edit Shop Modal -->
    <AppModal :open="!!editing" :title="$t('platform_shops.edit_modal_title')" size="sm" @update:open="(v) => !v && (editing = null)">
      <form id="edit-shop-form" class="flex flex-col gap-3" @submit.prevent="saveEdit">
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">{{ $t('platform_shops.field_name') }}</span>
          <input v-model.trim="editForm.name" class="input-field" required maxlength="150" >
        </label>
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">{{ $t('platform_shops.field_phone') }}</span>
          <PhoneInput v-model="editForm.phone" />
        </label>
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-semibold">{{ $t('platform_shops.field_commission') }}</span>
          <input v-model.number="editForm.commissionRate" type="number" min="0" max="100" step="0.1" class="input-field tnum" required >
        </label>
        <label class="flex items-center gap-2 text-sm cursor-pointer">
          <input v-model="editForm.isActive" type="checkbox" >
          <span>{{ $t('platform_shops.field_active') }}</span>
        </label>
        <FormError :message="editError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editing = null"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="edit-shop-form" class="btn-primary" :disabled="savingEdit"><AppIcon name="check" class="h-4 w-4" />{{ savingEdit ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>

    <!-- Members Modal -->
    <AppModal :open="!!memberShop" :title="$t('platform_shops.members_modal_title', { name: memberShop?.name ?? '' })" size="sm" @update:open="(v) => !v && (memberShop = null)">
      <div class="flex flex-col gap-4">
        <form class="flex flex-wrap gap-2" @submit.prevent="addMember">
          <input v-model.trim="memberForm.username" :placeholder="$t('platform_shops.member_username_placeholder')" class="input-field flex-1 min-w-[140px]" required >
          <select v-model="memberForm.role" class="input-field w-32">
            <option value="manager">manager</option>
            <option value="staff">staff</option>
            <option value="pack_team">pack_team</option>
            <option value="owner">owner</option>
          </select>
          <button type="submit" class="btn-primary text-sm" :disabled="addingMember">{{ $t('platform_shops.add_member') }}</button>
        </form>
        <FormError :message="memberError" />

        <ul class="divide-y divide-line border border-line rounded-lg">
          <li v-for="m in members" :key="m.memberId" class="flex items-center justify-between px-3 py-2 text-sm">
            <div>
              <p class="font-semibold text-ink">{{ m.username }} <span class="text-xs text-ink-muted">({{ m.role }})</span></p>
              <p class="text-xs text-ink-muted">{{ m.fullName || '—' }} · {{ m.phone || '—' }}</p>
            </div>
            <button type="button" class="btn-ghost text-xs text-danger px-2 py-1" @click="removeMember(m.userId)">{{ $t('platform_shops.remove_member') }}</button>
          </li>
          <li v-if="!members.length" class="px-3 py-4 text-center text-xs text-ink-muted">{{ $t('platform_shops.no_members') }}</li>
        </ul>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { KYC_STATUS_TONE } from '../../domain/models/Trust';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { shopRepository, type ShopAdminSummary, type ShopMemberView } from '../../infrastructure/api/ShopRepository';
import type { ShopMemberRole } from '../../domain/models/User';
import { onLiveWork, onOrderActivity, refreshBadges } from '../../composables/useOrderAlerts';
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
    refreshBadges();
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
