<template>
  <!-- Report a product that looks fake, illegal or misleading; the marketplace team checks it -->
  <button type="button" class="btn-ghost h-9 px-3 text-xs text-ink-muted" @click="openForm">
    <AppIcon name="flag" class="h-4 w-4" />{{ $t('report.button') }}
  </button>
  <AppModal v-model:open="open" :title="$t('report.title')" size="md">
    <p v-if="sent" class="text-sm text-success">{{ $t('report.thanks') }}</p>
    <form v-else id="report-form" class="flex flex-col gap-3" @submit.prevent="send">
      <p class="text-sm text-ink-muted">{{ $t('report.intro') }}</p>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('report.reason') }}</span>
        <select v-model="form.reason" class="input-field" required>
          <option v-for="r in REPORT_REASONS" :key="r" :value="r">{{ $t(`report.reason_${r}`) }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('report.detail') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
        <textarea v-model.trim="form.detail" rows="3" class="input-field" maxlength="1000" />
      </label>
      <label v-if="!authStore.isAuthenticated" class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('report.email') }}</span>
        <input v-model.trim="form.email" type="email" class="input-field" maxlength="255" required>
      </label>
      <FormError :message="error" />
    </form>
    <template #footer>
      <button type="button" class="btn-secondary" @click="open = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.close') }}</button>
      <button v-if="!sent" type="submit" form="report-form" class="btn-primary" :disabled="sending"><AppIcon name="send" class="h-4 w-4" />{{ $t('report.send') }}</button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useAuthStore } from '../../application/stores/auth';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import { REPORT_REASONS, type ReportReason } from '../../domain/models/Trust';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ productId: number }>();
const authStore = useAuthStore();

const open = ref(false);
const sent = ref(false);
const sending = ref(false);
const error = ref('');
const form = reactive({ reason: 'counterfeit' as ReportReason, detail: '', email: '' });

const openForm = () => {
  sent.value = false;
  error.value = '';
  open.value = true;
};

const send = async () => {
  sending.value = true;
  error.value = '';
  try {
    await trustRepository.reportProduct(props.productId, { reason: form.reason, detail: form.detail || undefined, email: form.email || undefined });
    sent.value = true;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    sending.value = false;
  }
};
</script>
