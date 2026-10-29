<template>
  <div v-if="payment && hasPaymentDetails(payment)" class="rounded border border-line bg-surface p-4 flex flex-col sm:flex-row gap-4">
    <img v-if="qr" :src="qr" :alt="$t('payment.qr_alt')" class="w-40 h-40 object-contain rounded border border-line bg-white self-center">
    <dl class="flex-1 text-sm space-y-1.5">
      <div v-if="payment.bankName"><dt class="text-xs text-ink-muted">{{ $t('payment.bank') }}</dt><dd class="font-semibold">{{ payment.bankName }}</dd></div>
      <div v-if="payment.accountNo">
        <dt class="text-xs text-ink-muted">{{ $t('payment.account_no') }}</dt>
        <dd class="flex items-center gap-2">
          <span class="text-base font-bold font-mono tnum">{{ payment.accountNo }}</span>
          <button type="button" class="btn-ghost px-2 py-0 min-h-7 text-xs" @click="copy(payment.accountNo)">{{ copied === payment.accountNo ? $t('payment.copied') : $t('payment.copy') }}</button>
        </dd>
      </div>
      <div v-if="payment.accountName"><dt class="text-xs text-ink-muted">{{ $t('payment.account_name') }}</dt><dd class="font-semibold">{{ payment.accountName }}</dd></div>
      <div v-if="payment.promptPayId">
        <dt class="text-xs text-ink-muted">{{ $t('payment.promptpay') }}</dt>
        <dd class="flex items-center gap-2">
          <span class="font-bold font-mono tnum">{{ payment.promptPayId }}</span>
          <button type="button" class="btn-ghost px-2 py-0 min-h-7 text-xs" @click="copy(payment.promptPayId)">{{ copied === payment.promptPayId ? $t('payment.copied') : $t('payment.copy') }}</button>
        </dd>
      </div>
      <p v-if="payment.instructions" class="text-xs text-ink-muted whitespace-pre-line pt-1">{{ payment.instructions }}</p>
    </dl>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { hasPaymentDetails, type PaymentSetting } from '../../domain/models/Settings';
import { useMediaUrl } from '../../composables/useMediaUrl';

const media = useMediaUrl();
const payment = ref<PaymentSetting | null>(null);
const copied = ref<string | null>(null);
const qr = computed(() => media(payment.value?.qrImageUrl));

const copy = async (value: string | null) => {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value.replace(/[^0-9]/g, ''));
    copied.value = value;
  } catch {
    // Clipboard blocked: the number is on screen to type in.
  }
};

onMounted(async () => {
  try {
    payment.value = await settingsRepository.getPayment();
  } catch {
    // Without details the slip upload still works.
  }
});
</script>
