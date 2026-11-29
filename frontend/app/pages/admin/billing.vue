<template>
  <div class="flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" :message="error" retry @retry="load" />
    <template v-else-if="status">
      <!-- Where the shop stands: open until when, or closed -->
      <section class="panel p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div class="flex-1 min-w-0 flex flex-col gap-1">
          <span class="text-xs text-ink-muted">{{ $t('billing.current') }}</span>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-bold truncate">{{ status.name }}</h2>
            <span :class="PLAN_STATE_TONE[status.state]">{{ $t(`billing.state_${status.state}`) }}</span>
          </div>
          <p v-if="status.planEndsAt" class="text-sm text-ink-muted tnum">
            {{ $t('billing.ends_on') }} {{ f.date(status.planEndsAt) }}
            <span v-if="status.state !== 'expired'" class="font-semibold text-ink"> · {{ $t('billing.days_left', { n: status.daysLeft }) }}</span>
          </p>
        </div>
      </section>

      <p v-if="pending" class="rounded border border-line bg-surface-2 p-3 text-sm">{{ $t('billing.pending_notice') }}</p>
      <p v-else-if="notice" :class="['rounded border p-3 text-sm', status.state === 'expiring' ? 'border-warning-line bg-warning-soft text-warning' : 'border-danger bg-danger-soft text-danger']">{{ notice }}</p>

      <!-- Buy a package: choose → transfer → send the slip -->
      <div v-if="!pending" class="grid gap-5 lg:grid-cols-[1fr_20rem] items-start">
        <section class="panel p-5 flex flex-col gap-3">
          <h2 class="font-bold">{{ $t('billing.choose_plan') }}</h2>
          <EmptyState v-if="!plans.length" :message="$t('billing.no_plans')" icon="tag" />
          <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <button
              v-for="p in plans"
              :key="p.planId"
              type="button"
              :aria-pressed="chosen?.planId === p.planId"
              :class="['rounded-lg border p-4 text-left flex flex-col gap-1 transition-colors', chosen?.planId === p.planId ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2']"
              @click="chosen = p"
            >
              <span class="font-bold">{{ planName(p) }}</span>
              <span class="text-xs text-ink-muted">{{ $t('billing.months', { n: p.months }) }}</span>
              <span class="text-lg font-bold tnum text-primary">{{ f.money(p.price) }}</span>
              <span class="text-xs text-ink-subtle tnum">{{ $t('billing.per_month', { price: f.money(pricePerMonth(p)) }) }}</span>
            </button>
          </div>
        </section>

        <section class="panel p-5 flex flex-col gap-3">
          <h2 class="font-bold">{{ $t('billing.transfer_to') }}</h2>
          <template v-if="hasBillingAccount(account)">
            <img v-if="qr" :src="qr" :alt="$t('payment.qr_alt')" class="w-44 h-44 object-contain rounded border border-line bg-white self-center">
            <dl class="text-sm space-y-1.5">
              <div v-if="account!.bankName"><dt class="text-xs text-ink-muted">{{ $t('payment.bank') }}</dt><dd class="font-semibold">{{ account!.bankName }}</dd></div>
              <div v-if="account!.accountNo"><dt class="text-xs text-ink-muted">{{ $t('payment.account_no') }}</dt><dd class="font-bold font-mono tnum">{{ account!.accountNo }}</dd></div>
              <div v-if="account!.accountName"><dt class="text-xs text-ink-muted">{{ $t('payment.account_name') }}</dt><dd class="font-semibold">{{ account!.accountName }}</dd></div>
              <p v-if="account!.instructions" class="text-xs text-ink-muted whitespace-pre-line pt-1">{{ account!.instructions }}</p>
            </dl>
          </template>
          <p v-else class="text-sm text-warning">{{ $t('billing.no_account') }}</p>

          <form class="flex flex-col gap-3 border-t border-line pt-3" @submit.prevent="send">
            <h2 class="font-bold">{{ $t('billing.send_slip') }}</h2>
            <div v-if="chosen" class="flex items-center justify-between text-sm">
              <span class="text-ink-muted">{{ $t('billing.amount_to_pay') }}</span>
              <span class="font-bold tnum">{{ f.money(chosen.price) }}</span>
            </div>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('billing.slip_file') }}</span>
              <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" class="input-field py-1.5" @change="onFile">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('common.note') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
              <input v-model.trim="note" class="input-field" maxlength="500">
            </label>
            <FormError :message="formError" />
            <button type="submit" class="btn-primary" :disabled="sending || !plans.length"><AppIcon name="upload" class="h-4 w-4" />{{ sending ? $t('billing.sending') : $t('billing.send') }}</button>
          </form>
        </section>
      </div>

      <!-- Every payment and free time, newest first -->
      <section class="panel overflow-hidden">
        <h2 class="font-bold px-5 pt-4 pb-2">{{ $t('billing.history') }}</h2>
        <EmptyState v-if="!history.length" :message="$t('billing.no_history')" icon="receipt" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th class="w-12">#</th>
                <th>{{ $t('billing.col_date') }}</th>
                <th>{{ $t('billing.col_plan') }}</th>
                <th class="text-right">{{ $t('billing.col_amount') }}</th>
                <th>{{ $t('billing.col_status') }}</th>
                <th>{{ $t('billing.col_period') }}</th>
                <th>{{ $t('billing.col_note') }}</th>
                <th class="text-right">{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(s, i) in history" :key="s.subscriptionId">
                <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
                <td class="tnum whitespace-nowrap">{{ f.dateTime(s.createdAt) }}</td>
                <td>{{ subscriptionLabel(s) }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(s.amount) }}</td>
                <td><span :class="SUBSCRIPTION_STATUS_TONE[s.status]">{{ $t(`billing.status_${s.status}`) }}</span></td>
                <td class="tnum text-xs whitespace-nowrap text-ink-muted">{{ s.periodEnd ? `${f.date(s.periodStart)} – ${f.date(s.periodEnd)}` : '—' }}</td>
                <td class="max-w-[240px] truncate" :class="s.rejectReason ? 'text-danger' : 'text-ink-muted'" :title="s.rejectReason || s.note || undefined">{{ s.rejectReason || s.note || '—' }}</td>
                <td class="text-right">
                  <button v-if="s.hasSlip" type="button" class="btn-ghost px-2" :aria-label="$t('billing.view_slip')" :title="$t('billing.view_slip')" @click="openSlip(s)"><AppIcon name="image" class="h-4 w-4" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <AppModal v-model:open="slipOpen" :title="$t('billing.view_slip')">
      <img v-if="slipUrl" :src="slipUrl" :alt="$t('order.slip')" class="rounded border border-line max-h-[70vh] mx-auto">
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { billingRepository } from '../../infrastructure/api/BillingRepository';
import {
  PLAN_STATE_TONE, SUBSCRIPTION_STATUS_TONE, hasBillingAccount, pricePerMonth,
  type BillingSettings, type ShopPlan, type ShopPlanStatus, type ShopSubscription,
} from '../../domain/models/Billing';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t, locale } = useI18n();
const f = useFormat();
const dialog = useDialog();
const media = useMediaUrl();
const authStore = useAuthStore();

const status = ref<ShopPlanStatus | null>(null);
const history = ref<ShopSubscription[]>([]);
const plans = ref<ShopPlan[]>([]);
const account = ref<BillingSettings | null>(null);
const loading = ref(true);
const error = ref('');

const chosen = ref<ShopPlan | null>(null);
const slipFile = ref<File | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const note = ref('');
const sending = ref(false);
const formError = ref('');

const qr = computed(() => media(account.value?.qrImageUrl));
const pending = computed(() => history.value.some((s) => s.status === 'pending'));
const notice = computed(() => {
  const s = status.value;
  if (!s) return '';
  if (s.state === 'expiring') return t('billing.expiring_notice', { n: s.daysLeft });
  if (s.state === 'expired') return t('billing.expired_notice');
  if (s.state === 'none') return t('billing.none_notice');
  return '';
});

const planName = (p: { name: string; nameEn: string | null }) => (locale.value === 'en' && p.nameEn ? p.nameEn : p.name);
const subscriptionLabel = (s: ShopSubscription) => {
  if (s.kind === 'grant') return t('billing.kind_grant');
  const name = s.planName ? planName({ name: s.planName, nameEn: s.planNameEn }) : '';
  return [name, t('billing.months', { n: s.months })].filter(Boolean).join(' · ');
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [mine, list, settings] = await Promise.all([billingRepository.getMine(), billingRepository.getPlans(), billingRepository.getSettings()]);
    status.value = mine.plan;
    history.value = mine.subscriptions;
    plans.value = list;
    account.value = settings;
    if (!chosen.value || !list.some((p) => p.planId === chosen.value!.planId)) chosen.value = list[0] ?? null;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const onFile = (e: Event) => {
  slipFile.value = (e.target as HTMLInputElement).files?.[0] ?? null;
};

const send = async () => {
  formError.value = '';
  if (!chosen.value || !slipFile.value) {
    formError.value = t('billing.pick_plan_first');
    return;
  }
  sending.value = true;
  try {
    await billingRepository.pay(chosen.value.planId, slipFile.value, note.value || undefined);
    slipFile.value = null;
    note.value = '';
    if (fileInput.value) fileInput.value.value = '';
    void dialog.success(t('billing.sent'));
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    sending.value = false;
  }
};

const slipOpen = ref(false);
const slipUrl = ref('');
const openSlip = async (s: ShopSubscription) => {
  try {
    if (slipUrl.value) URL.revokeObjectURL(slipUrl.value);
    slipUrl.value = await billingRepository.getSlipObjectUrl(s.subscriptionId);
    slipOpen.value = true;
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

onMounted(async () => {
  await load();
  // The banner and the shop switcher read the plan from the shop list: keep it fresh.
  void authStore.fetchUser().catch(() => undefined);
});
</script>
