<template>
  <section class="panel p-5 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-2">
      <h2 class="font-bold">{{ $t('order.slip') }}</h2>
      <StatusBadge v-if="order.hasSlip && order.slipStatus" :status="order.slipStatus" group="slipStatus" />
    </div>
    <p v-if="!order.hasSlip" class="text-sm text-ink-subtle">{{ $t('slip.none') }}</p>
    <template v-else>
      <button v-if="!slipUrl" type="button" class="btn-secondary" @click="showSlip"><AppIcon name="image" class="h-4 w-4" />{{ $t('slip.view') }}</button>
      <a v-else :href="slipUrl" target="_blank" rel="noopener"><img :src="slipUrl" :alt="$t('order.slip')" class="rounded border border-line max-h-96 mx-auto" ></a>
      <dl class="text-sm space-y-1">
        <div v-if="order.slipAmount != null" class="flex justify-between"><dt class="text-ink-muted">{{ $t('slip.amount') }}</dt><dd class="tnum">{{ f.money(order.slipAmount) }}</dd></div>
        <div v-if="order.paymentRef" class="flex justify-between gap-2"><dt class="text-ink-muted">{{ $t('slip.ref') }}</dt><dd class="font-mono text-xs truncate">{{ order.paymentRef }}</dd></div>
        <div v-if="order.slipMessage"><dd class="text-xs text-ink-muted">{{ order.slipMessage }}</dd></div>
      </dl>
      <div v-if="order.status === 'pending_payment' && order.slipStatus === 'pending_review'" class="flex gap-2">
        <button type="button" class="btn-primary flex-1" :disabled="busy" @click="emit('accept')"><AppIcon name="check" class="h-4 w-4" />{{ $t('slip.accept') }}</button>
        <button type="button" class="btn-danger flex-1" :disabled="busy" @click="openReject"><AppIcon name="close" class="h-4 w-4" />{{ $t('slip.reject') }}</button>
      </div>
    </template>

    <!-- Reject a slip: the reason is shown to the customer, who can send another -->
    <AppModal v-model:open="rejectOpen" :title="$t('slip.reject')" :subtitle="order.orderNo" size="md">
      <form id="reject-form" class="flex flex-col gap-3" @submit.prevent="rejectSlip">
        <img v-if="slipUrl" :src="slipUrl" :alt="$t('order.slip')" class="rounded border border-line max-h-56 mx-auto">
        <p class="text-sm text-ink-muted">{{ $t('slip.reject_reason') }}</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="r in REJECT_REASONS" :key="r" type="button" :class="['px-3 h-8 rounded-full border text-xs font-semibold', rejectReason === $t(`slipReject.${r}`) ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2']" @click="rejectReason = $t(`slipReject.${r}`)">
            {{ $t(`slipReject.${r}`) }}
          </button>
        </div>
        <textarea v-model.trim="rejectReason" rows="3" class="input-field" maxlength="255" :aria-label="$t('slip.reject_reason')" />
        <FormError :message="rejectError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="rejectOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="reject-form" class="btn-danger" :disabled="rejecting"><AppIcon name="close" class="h-4 w-4" />{{ rejecting ? $t('common.saving') : $t('slip.reject') }}</button>
      </template>
    </AppModal>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import type { Order } from '../../domain/models/Order';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

// The transfer slip on a bill: view it, accept it (the page moves the bill to paid) or reject it.
const props = defineProps<{ order: Order; busy?: boolean }>();
const emit = defineEmits<{ accept: []; rejected: [order: Order] }>();

// Common reasons one tap away; the text stays editable.
const REJECT_REASONS = ['amount', 'unreadable', 'wrong_account', 'duplicate'] as const;

const dialog = useDialog();
const f = useFormat();
const slipUrl = ref<string | null>(null);
const rejectOpen = ref(false);
const rejectReason = ref('');
const rejectError = ref('');
const rejecting = ref(false);

const showSlip = async () => {
  try {
    slipUrl.value = await orderRepository.getSlipObjectUrl(props.order.orderId);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

const openReject = async () => {
  rejectReason.value = '';
  rejectError.value = '';
  rejectOpen.value = true;
  if (!slipUrl.value) await showSlip();
};

const rejectSlip = async () => {
  rejecting.value = true;
  rejectError.value = '';
  try {
    emit('rejected', await orderRepository.rejectSlip(props.order.orderId, rejectReason.value || undefined));
    rejectOpen.value = false;
  } catch (err) {
    rejectError.value = getErrorMessage(err);
  } finally {
    rejecting.value = false;
  }
};

onBeforeUnmount(() => slipUrl.value && URL.revokeObjectURL(slipUrl.value));
</script>
