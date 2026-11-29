<template>
  <!-- The owner's identity check (KYC): ID card or passport, checked by the platform before the shop opens -->
  <section class="panel p-5 flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-2">
      <AppIcon name="shield" class="h-5 w-5 text-primary" />
      <h2 class="font-bold flex-1">{{ $t('kyc.title') }}</h2>
      <span v-if="kyc" :class="KYC_STATUS_TONE[kyc.status]">{{ $t(`kyc.status_${kyc.status}`) }}</span>
    </div>

    <LoadingSpinner v-if="loading" />
    <template v-else>
      <p v-if="kyc?.status === 'approved'" class="text-sm text-success">{{ $t('kyc.approved_note', { name: kyc.fullName }) }}</p>
      <p v-else-if="kyc?.status === 'pending'" class="text-sm text-ink-muted">{{ $t('kyc.pending_note') }}</p>
      <p v-else-if="kyc?.status === 'rejected'" class="rounded border border-danger-line bg-danger-soft p-3 text-sm text-danger">{{ $t('kyc.rejected_note', { reason: kyc.rejectReason }) }}</p>
      <p v-else class="text-sm text-ink-muted">{{ $t('kyc.intro') }}</p>

      <form v-if="!kyc || kyc.status !== 'approved'" class="flex flex-col gap-3" @submit.prevent="submit">
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('kyc.doc_type') }}</span>
            <select v-model="form.docType" class="input-field">
              <option value="id_card">{{ $t('kyc.doc_id_card') }}</option>
              <option value="passport">{{ $t('kyc.doc_passport') }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('kyc.doc_number') }}</span>
            <input v-model.trim="form.docNumber" class="input-field font-mono" maxlength="50" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('kyc.full_name') }}</span>
            <input v-model.trim="form.fullName" class="input-field" maxlength="150" required>
          </label>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ form.docType === 'passport' ? $t('kyc.photo_page') : $t('kyc.front') }}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field py-1.5" required @change="pick($event, 'front')">
          </label>
          <label v-if="form.docType === 'id_card'" class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('kyc.back') }}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field py-1.5" required @change="pick($event, 'back')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('kyc.selfie') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field py-1.5" @change="pick($event, 'selfie')">
          </label>
        </div>
        <p class="text-xs text-ink-subtle">{{ $t('kyc.privacy') }}</p>
        <FormError :message="error" />
        <button type="submit" class="btn-primary self-start" :disabled="sending"><AppIcon name="upload" class="h-4 w-4" />{{ sending ? $t('billing.sending') : $t('kyc.send') }}</button>
      </form>
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import { KYC_STATUS_TONE, type KycDocType, type ShopKyc } from '../../domain/models/Trust';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ shopId: number }>();
const emit = defineEmits<{ sent: [kyc: ShopKyc] }>();

const kyc = ref<ShopKyc | null>(null);
const loading = ref(true);
const sending = ref(false);
const error = ref('');
const form = reactive({ docType: 'id_card' as KycDocType, docNumber: '', fullName: '' });
const files = reactive<{ front: File | null; back: File | null; selfie: File | null }>({ front: null, back: null, selfie: null });

const pick = (e: Event, which: 'front' | 'back' | 'selfie') => {
  files[which] = (e.target as HTMLInputElement).files?.[0] ?? null;
};

const submit = async () => {
  if (!files.front) return;
  sending.value = true;
  error.value = '';
  try {
    kyc.value = await trustRepository.submitKyc(props.shopId, {
      ...form, front: files.front, back: form.docType === 'id_card' ? files.back : null, selfie: files.selfie,
    });
    emit('sent', kyc.value);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    sending.value = false;
  }
};

onMounted(async () => {
  try {
    kyc.value = await trustRepository.getKyc(props.shopId);
    if (kyc.value) Object.assign(form, { docType: kyc.value.docType, docNumber: kyc.value.docNumber, fullName: kyc.value.fullName });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
});
</script>
