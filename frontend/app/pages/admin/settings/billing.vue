<template>
  <div class="max-w-5xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="loadError" :message="loadError" retry @retry="load" />
    <template v-else>
      <!-- The platform's own account: shops pay their packages into it -->
      <div class="grid gap-5 lg:grid-cols-[1fr_18rem] items-start">
        <form class="panel p-5 flex flex-col gap-3" @submit.prevent="saveSettings">
          <h2 class="font-bold">{{ $t('billing.account_title') }}</h2>
          <p class="text-xs text-ink-subtle">{{ $t('billing.account_hint') }}</p>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('payment.bank') }}</span>
              <input v-model.trim="form.bankName" class="input-field" maxlength="100" :placeholder="$t('payment.bank_hint')">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('payment.account_no') }}</span>
              <input v-model.trim="form.accountNo" class="input-field font-mono tnum" maxlength="50">
            </label>
            <label class="flex flex-col gap-1.5 sm:col-span-2">
              <span class="text-sm font-semibold">{{ $t('payment.account_name') }}</span>
              <input v-model.trim="form.accountName" class="input-field" maxlength="150">
            </label>
          </div>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('payment.instructions') }}</span>
            <textarea v-model.trim="form.instructions" rows="3" class="input-field" maxlength="2000" />
          </label>
          <label class="flex flex-col gap-1.5 sm:max-w-xs">
            <span class="text-sm font-semibold">{{ $t('billing.trial_days') }}</span>
            <input v-model.number="form.trialDays" type="number" min="0" max="3660" step="1" class="input-field tnum">
            <span class="text-xs text-ink-subtle">{{ $t('billing.trial_hint') }}</span>
          </label>
          <FormError :message="settingsError" />
          <button type="submit" class="btn-primary self-end" :disabled="savingSettings"><AppIcon name="check" class="h-4 w-4" />{{ savingSettings ? $t('common.saving') : $t('common.save') }}</button>
        </form>

        <section class="panel p-5 flex flex-col gap-3 items-center text-center">
          <h2 class="font-bold self-start">{{ $t('payment.qr') }}</h2>
          <img v-if="qr" :src="qr" :alt="$t('payment.qr_alt')" class="w-48 h-48 object-contain rounded border border-line bg-white">
          <div v-else class="w-48 h-48 rounded border border-dashed border-line-strong flex items-center justify-center text-ink-subtle">
            <AppIcon name="image" class="h-10 w-10" />
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <label class="btn-secondary cursor-pointer">
              <AppIcon name="upload" class="h-4 w-4" />{{ qr ? $t('payment.qr_change') : $t('payment.qr_upload') }}
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="savingSettings" @change="uploadQr">
            </label>
            <button v-if="qr" type="button" class="btn-secondary text-danger" :disabled="savingSettings" @click="removeQr"><AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}</button>
          </div>
        </section>
      </div>

      <!-- Packages shops can buy -->
      <section class="panel overflow-hidden">
        <div class="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
          <h2 class="font-bold">{{ $t('billing.plans_title') }}</h2>
          <button type="button" class="btn-primary px-3 sm:px-4 whitespace-nowrap" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('billing.add_plan') }}</button>
        </div>
        <EmptyState v-if="!plans.length" :message="$t('billing.no_plans')" icon="tag" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th class="w-12">#</th>
                <th>{{ $t('billing.plan_name') }}</th>
                <th class="text-right">{{ $t('billing.plan_months') }}</th>
                <th class="text-right">{{ $t('billing.plan_price') }}</th>
                <th class="text-right">{{ $t('billing.col_per_month') }}</th>
                <th>{{ $t('product.status') }}</th>
                <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, i) in plans" :key="p.planId">
                <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
                <td>
                  <span class="font-semibold">{{ p.name }}</span>
                  <span v-if="p.nameEn" class="block text-[11px] text-ink-subtle">{{ p.nameEn }}</span>
                </td>
                <td class="text-right tnum">{{ p.months }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(p.price) }}</td>
                <td class="text-right tnum text-ink-muted">{{ f.money(pricePerMonth(p)) }}</td>
                <td><span :class="p.isActive ? 'badge-success' : 'badge-neutral'">{{ p.isActive ? $t('billing.plan_active') : $t('billing.plan_off') }}</span></td>
                <td>
                  <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                    <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" :title="$t('common.edit')" @click="openEditor(p)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.name : $t('billing.add_plan')" size="md">
      <form id="plan-form" class="flex flex-col gap-3" @submit.prevent="savePlan">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.plan_name') }}</span>
            <input v-model.trim="plan.name" class="input-field" maxlength="100" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.plan_name_en') }}</span>
            <input v-model.trim="plan.nameEn" class="input-field" maxlength="100">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.plan_months') }}</span>
            <input v-model.number="plan.months" type="number" min="1" max="36" step="1" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-semibold">{{ $t('billing.plan_price') }}</span>
              <span v-if="plan.price" class="text-xs font-bold text-primary tnum">{{ f.money(plan.price) }}</span>
            </div>
            <input v-model.number="plan.price" type="number" min="0" step="1000" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.plan_sort') }}</span>
            <input v-model.number="plan.sortOrder" type="number" step="1" class="input-field tnum">
          </label>
          <label class="flex items-center gap-2 self-end pb-2 cursor-pointer select-none text-sm font-medium">
            <input v-model="plan.isActive" type="checkbox" class="rounded text-primary focus:ring-primary h-4 w-4">
            <span>{{ $t('billing.plan_active') }}</span>
          </label>
        </div>
        <FormError :message="planError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="plan-form" class="btn-primary" :disabled="savingPlan"><AppIcon name="check" class="h-4 w-4" />{{ savingPlan ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { billingRepository } from '../../../infrastructure/api/BillingRepository';
import { pricePerMonth, type BillingSettings, type ShopPlan } from '../../../domain/models/Billing';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { useMediaUrl } from '../../../composables/useMediaUrl';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const f = useFormat();
const dialog = useDialog();
const media = useMediaUrl();

const loading = ref(true);
const loadError = ref('');
const saved = ref<BillingSettings | null>(null);
const form = reactive({ bankName: '', accountName: '', accountNo: '', instructions: '', trialDays: 90 });
const savingSettings = ref(false);
const settingsError = ref('');
const qr = computed(() => media(saved.value?.qrImageUrl));

const plans = ref<ShopPlan[]>([]);

const fill = (s: BillingSettings) => {
  saved.value = s;
  Object.assign(form, {
    bankName: s.bankName ?? '', accountName: s.accountName ?? '', accountNo: s.accountNo ?? '',
    instructions: s.instructions ?? '', trialDays: s.trialDays ?? 90,
  });
};

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const [settings, list] = await Promise.all([billingRepository.getSettings(), billingRepository.getPlans(true)]);
    fill(settings);
    plans.value = list;
  } catch (err) {
    loadError.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const runSettings = async (action: () => Promise<BillingSettings>, message?: string) => {
  savingSettings.value = true;
  settingsError.value = '';
  try {
    fill(await action());
    if (message) void dialog.success(message);
  } catch (err) {
    settingsError.value = getErrorMessage(err);
  } finally {
    savingSettings.value = false;
  }
};
const saveSettings = () => runSettings(() => billingRepository.saveSettings({ ...form }), t('common.saved'));
const uploadQr = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void runSettings(() => billingRepository.uploadQr(file));
};
const removeQr = () => runSettings(() => billingRepository.removeQr());

const editorOpen = ref(false);
const editing = ref<ShopPlan | null>(null);
const plan = reactive({ name: '', nameEn: '', months: 1, price: 0, sortOrder: 0, isActive: true });
const savingPlan = ref(false);
const planError = ref('');
const openEditor = (p: ShopPlan | null) => {
  editing.value = p;
  planError.value = '';
  Object.assign(plan, p
    ? { name: p.name, nameEn: p.nameEn ?? '', months: p.months, price: p.price, sortOrder: p.sortOrder, isActive: p.isActive }
    : { name: '', nameEn: '', months: 1, price: 0, sortOrder: plans.value.length, isActive: true });
  editorOpen.value = true;
};
const savePlan = async () => {
  savingPlan.value = true;
  planError.value = '';
  try {
    const input = { ...plan, nameEn: plan.nameEn || null };
    if (editing.value) await billingRepository.updatePlan(editing.value.planId, input);
    else await billingRepository.createPlan(input);
    editorOpen.value = false;
    plans.value = await billingRepository.getPlans(true);
  } catch (err) {
    planError.value = getErrorMessage(err);
  } finally {
    savingPlan.value = false;
  }
};

onMounted(load);
</script>
