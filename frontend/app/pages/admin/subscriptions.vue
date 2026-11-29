<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Status filter on the left; give free time on the right -->
    <div class="flex items-center justify-between gap-2">
      <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('billing.col_status')" @change="goTo(1)">
        <option value="">{{ $t('billing.all_status') }}</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ $t(`billing.status_${s}`) }}</option>
      </select>
      <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" @click="openGrant"><AppIcon name="plus" class="h-4 w-4" />{{ $t('billing.grant') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('billing.no_payments')" icon="receipt" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('billing.col_date') }}</th>
              <th>{{ $t('billing.col_shop') }}</th>
              <th>{{ $t('billing.col_plan') }}</th>
              <th class="text-right">{{ $t('billing.col_months') }}</th>
              <th class="text-right">{{ $t('billing.col_amount') }}</th>
              <th>{{ $t('billing.col_status') }}</th>
              <th>{{ $t('billing.col_period') }}</th>
              <th>{{ $t('billing.col_note') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, i) in rows" :key="s.subscriptionId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(s.createdAt) }}</td>
              <td class="font-semibold">{{ s.shopName ?? `#${s.shopId}` }}</td>
              <td>{{ s.kind === 'grant' ? $t('billing.kind_grant') : planName(s) }}</td>
              <td class="text-right tnum">{{ s.months || '—' }}</td>
              <td class="text-right tnum font-semibold">{{ f.money(s.amount) }}</td>
              <td><span :class="SUBSCRIPTION_STATUS_TONE[s.status]">{{ $t(`billing.status_${s.status}`) }}</span></td>
              <td class="tnum text-xs whitespace-nowrap text-ink-muted">{{ s.periodEnd ? `${f.date(s.periodStart)} – ${f.date(s.periodEnd)}` : '—' }}</td>
              <td class="max-w-[220px] truncate" :class="s.rejectReason ? 'text-danger' : 'text-ink-muted'" :title="s.rejectReason || s.note || undefined">{{ s.rejectReason || s.note || '—' }}</td>
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button v-if="s.hasSlip" type="button" class="btn-ghost px-2" :aria-label="$t('billing.view_slip')" :title="$t('billing.view_slip')" @click="openSlip(s)"><AppIcon name="image" class="h-4 w-4" /></button>
                  <template v-if="s.status === 'pending'">
                    <button type="button" class="btn-primary h-8 px-3 text-xs" @click="approve(s)"><AppIcon name="check" class="h-4 w-4" />{{ $t('billing.approve') }}</button>
                    <button type="button" class="btn-danger h-8 px-3 text-xs" @click="openReject(s)"><AppIcon name="close" class="h-4 w-4" />{{ $t('billing.reject') }}</button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <!-- The slip, and refusing it with a reason the shop will see -->
    <AppModal v-model:open="slipOpen" :title="$t('billing.view_slip')" :subtitle="current ? `${current.shopName} · ${f.money(current.amount)}` : ''">
      <img v-if="slipUrl" :src="slipUrl" :alt="$t('order.slip')" class="rounded border border-line max-h-[70vh] mx-auto">
    </AppModal>

    <AppModal v-model:open="rejectOpen" :title="$t('billing.reject')" :subtitle="current ? `${current.shopName} · ${f.money(current.amount)}` : ''" size="md">
      <form id="reject-plan-form" class="flex flex-col gap-3" @submit.prevent="reject">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('billing.reject_reason') }}</span>
          <textarea v-model.trim="rejectReason" rows="3" class="input-field" maxlength="255" required />
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="rejectOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="reject-plan-form" class="btn-danger" :disabled="busy"><AppIcon name="close" class="h-4 w-4" />{{ busy ? $t('common.saving') : $t('billing.reject') }}</button>
      </template>
    </AppModal>

    <AppModal v-model:open="grantOpen" :title="$t('billing.grant')" size="md">
      <form id="grant-form" class="flex flex-col gap-3" @submit.prevent="grant">
        <p class="text-sm text-ink-muted">{{ $t('billing.grant_hint') }}</p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('billing.choose_shop') }}</span>
          <select v-model="grantForm.shopId" class="input-field" required>
            <option v-for="s in shops" :key="s.shopId" :value="s.shopId">
              {{ s.name }}{{ s.planEndsAt ? ` · ${$t('billing.ends_on')} ${f.date(s.planEndsAt)}` : '' }}
            </option>
          </select>
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.grant_amount') }}</span>
            <input v-model.number="grantForm.amount" type="number" min="1" step="1" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.grant_unit') }}</span>
            <select v-model="grantForm.unit" class="input-field">
              <option value="days">{{ $t('billing.unit_days') }}</option>
              <option value="months">{{ $t('billing.unit_months') }}</option>
            </select>
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
          <input v-model.trim="grantForm.note" class="input-field" maxlength="255">
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="grantOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="grant-form" class="btn-primary" :disabled="busy"><AppIcon name="check" class="h-4 w-4" />{{ busy ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { billingRepository } from '../../infrastructure/api/BillingRepository';
import { shopRepository, type ShopAdminSummary } from '../../infrastructure/api/ShopRepository';
import { SUBSCRIPTION_STATUS_TONE, type ShopSubscription, type SubscriptionStatus } from '../../domain/models/Billing';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const STATUSES: SubscriptionStatus[] = ['pending', 'approved', 'rejected'];

const { t, locale } = useI18n();
const f = useFormat();
const dialog = useDialog();

// Waiting payments first: that is the work.
const status = ref<SubscriptionStatus | ''>('pending');
const rows = ref<ShopSubscription[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const loading = ref(false);
const error = ref('');

const planName = (s: ShopSubscription) => (locale.value === 'en' && s.planNameEn ? s.planNameEn : s.planName) ?? '—';

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await billingRepository.getSubscriptions({ status: status.value, page: page.value });
    rows.value = res.subscriptions;
    total.value = res.total;
    limit.value = res.limit;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; goTo(1); };

const current = ref<ShopSubscription | null>(null);
const busy = ref(false);
const formError = ref('');

const slipOpen = ref(false);
const slipUrl = ref('');
const openSlip = async (s: ShopSubscription) => {
  current.value = s;
  try {
    if (slipUrl.value) URL.revokeObjectURL(slipUrl.value);
    slipUrl.value = await billingRepository.getSlipObjectUrl(s.subscriptionId);
    slipOpen.value = true;
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

const approve = async (s: ShopSubscription) => {
  const ok = await dialog.confirm({
    message: t('billing.approve_confirm', { shop: s.shopName ?? `#${s.shopId}`, amount: f.money(s.amount), months: s.months }),
    confirmLabel: t('billing.approve'),
    onConfirm: () => billingRepository.approve(s.subscriptionId),
  });
  if (ok) await load();
};

const rejectOpen = ref(false);
const rejectReason = ref('');
const openReject = (s: ShopSubscription) => {
  current.value = s;
  rejectReason.value = '';
  formError.value = '';
  rejectOpen.value = true;
};
const reject = async () => {
  if (!current.value) return;
  busy.value = true;
  formError.value = '';
  try {
    await billingRepository.reject(current.value.subscriptionId, rejectReason.value);
    rejectOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const shops = ref<ShopAdminSummary[]>([]);
const grantOpen = ref(false);
const grantForm = reactive({ shopId: 0, amount: 30, unit: 'days' as 'days' | 'months', note: '' });
const openGrant = async () => {
  formError.value = '';
  try {
    if (!shops.value.length) shops.value = (await shopRepository.adminOverview()).filter((s) => s.isActive);
    grantForm.shopId = shops.value[0]?.shopId ?? 0;
    grantOpen.value = true;
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};
const grant = async () => {
  busy.value = true;
  formError.value = '';
  try {
    await billingRepository.grant(grantForm.shopId, {
      [grantForm.unit]: grantForm.amount,
      note: grantForm.note || undefined,
    });
    grantOpen.value = false;
    shops.value = [];
    void dialog.success(t('billing.granted'));
    status.value = '';
    goTo(1);
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

onLiveWork(['shop_subscription'], () => void load());
onMounted(load);
</script>
