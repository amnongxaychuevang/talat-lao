<template>
  <div class="max-w-4xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />
    <div v-else class="grid gap-5 lg:grid-cols-[1fr_18rem] items-start">
      <form class="panel p-5 flex flex-col gap-3" @submit.prevent="save">
        <!-- Bank | account no., then the account name -->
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
          <textarea v-model.trim="form.instructions" rows="3" class="input-field" maxlength="1000" :placeholder="$t('payment.instructions_hint')" />
        </label>
        <div class="grid gap-3 sm:grid-cols-2 border-t border-line pt-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('payment.shop_phone') }}</span>
            <!-- Laos country code shown in front; the number is saved as +856… -->
            <span class="flex">
              <span class="inline-flex items-center px-3 rounded-l border border-r-0 border-line-strong bg-surface-2 text-sm text-ink-muted tnum">+856</span>
              <input v-model.trim="form.shopPhone" class="input-field tnum rounded-l-none" maxlength="15" type="tel" inputmode="tel" placeholder="20 XXXX XXXX">
            </span>
            <span class="text-xs text-ink-subtle">{{ $t('payment.shop_phone_hint') }}</span>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('payment.unpaid_cancel_hours') }}</span>
            <input v-model.number="form.unpaidCancelHours" type="number" min="0" max="720" step="1" class="input-field tnum">
            <span class="text-xs text-ink-subtle">{{ $t('payment.unpaid_cancel_hint') }}</span>
          </label>
        </div>
        <FormError :message="error" />
        <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </form>

      <section class="panel p-5 flex flex-col gap-3 items-center text-center">
        <h2 class="font-bold self-start">{{ $t('payment.qr') }}</h2>
        <img v-if="qr" :src="qr" :alt="$t('payment.qr_alt')" class="w-48 h-48 object-contain rounded border border-line bg-white">
        <div v-else class="w-48 h-48 rounded border border-dashed border-line-strong flex items-center justify-center text-ink-subtle">
          <AppIcon name="image" class="h-10 w-10" />
        </div>
        <!-- Change and delete side by side -->
        <div class="flex flex-wrap items-center justify-center gap-2">
          <label class="btn-secondary cursor-pointer">
            <AppIcon name="upload" class="h-4 w-4" />{{ qr ? $t('payment.qr_change') : $t('payment.qr_upload') }}
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="saving" @change="uploadQr">
          </label>
          <button v-if="qr" type="button" class="btn-secondary text-danger" :disabled="saving" @click="removeQr"><AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}</button>
        </div>
        <p class="text-xs text-ink-subtle">{{ $t('payment.qr_hint') }}</p>
      </section>
    </div>

    <!-- What customers will see on their order page -->
    <section v-if="!loading" class="flex flex-col gap-2">
      <h2 class="text-sm font-bold text-ink-muted">{{ $t('payment.preview') }}</h2>
      <PaymentInfo :key="previewKey" :shop-id="authStore.activeShopId ?? undefined" :own="true" />
      <p v-if="!hasPaymentDetails(saved)" class="text-sm text-warning">{{ $t('payment.empty_warning') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import PaymentInfo from '../../../components/shop/PaymentInfo.vue';
import { settingsRepository } from '../../../infrastructure/api/SettingsRepository';
import { useAuthStore } from '../../../application/stores/auth';
import { hasPaymentDetails, type PaymentSetting } from '../../../domain/models/Settings';
import { useDialog } from '../../../composables/useDialog';
import { useMediaUrl } from '../../../composables/useMediaUrl';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const authStore = useAuthStore();
const dialog = useDialog();
const media = useMediaUrl();
const saved = ref<PaymentSetting | null>(null);
const form = reactive({ bankName: '', accountName: '', accountNo: '', instructions: '', shopPhone: '', unpaidCancelHours: 24 });
const loading = ref(true);
const saving = ref(false);
const error = ref('');
// Re-mounts the preview after each save so it shows the new details.
const previewKey = ref(0);
const qr = computed(() => media(saved.value?.qrImageUrl));

const fill = (p: PaymentSetting) => {
  saved.value = p;
  Object.assign(form, {
    bankName: p.bankName ?? '', accountName: p.accountName ?? '', accountNo: p.accountNo ?? '',
    instructions: p.instructions ?? '',
    shopPhone: localPart(p.shopPhone), unpaidCancelHours: p.unpaidCancelHours ?? 24,
  });
  previewKey.value += 1;
};

const run = async (action: () => Promise<PaymentSetting>, message?: string) => {
  saving.value = true;
  error.value = '';
  try {
    fill(await action());
    if (message) void dialog.success(message);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

// The box holds the number after +856 ("20 1234 5678"); older saves may be "020…" or "856…".
const localPart = (phone?: string | null) => (phone ?? '').replace(/\D/g, '').replace(/^856/, '').replace(/^0/, '');
const fullPhone = (box: string) => (localPart(box) ? `+856${localPart(box)}` : '');

const save = () => run(() => settingsRepository.updatePayment({ ...form, shopPhone: fullPhone(form.shopPhone) }), t('common.saved'));

const uploadQr = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void run(() => settingsRepository.uploadPaymentQr(file));
};

const removeQr = () => run(() => settingsRepository.removePaymentQr());

onMounted(async () => {
  try {
    fill(await settingsRepository.getPayment({ own: true }));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
});
</script>
