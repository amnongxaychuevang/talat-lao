<template>
  <article class="panel overflow-hidden">
    <header class="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-xs text-ink-subtle">{{ $t('order.order_no') }}</p>
        <p class="text-lg font-bold font-mono">{{ order.orderNo }}</p>
        <p class="text-xs text-ink-subtle">{{ f.dateTime(order.createdAt) }}</p>
      </div>
      <div class="flex items-center gap-2">
        <StatusBadge :status="order.status" />
        <!-- Same lines again, at today's prices -->
        <button type="button" class="btn-secondary" :disabled="reorderBusy" @click="reorder(order)">
          <AppIcon name="refresh" class="h-4 w-4" />{{ $t('reorder.button') }}
        </button>
      </div>
    </header>

    <!-- Shipping: courier and tracking number once the parcel has left -->
    <div v-if="order.courier" class="px-5 py-3 border-b border-line flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <span><span class="text-ink-muted">{{ $t('order.courier') }}:</span> <strong>{{ $t(`courier.${order.courier}`) }}</strong></span>
      <span v-if="order.trackingNo"><span class="text-ink-muted">{{ $t('order.tracking_no') }}:</span> <strong class="font-mono">{{ order.trackingNo }}</strong></span>
    </div>

    <ul>
      <li v-for="item in order.items" :key="item.itemId" class="flex items-center gap-3 px-5 py-2.5 border-b border-line text-sm">
        <span class="flex-1 min-w-0">
          <span class="font-semibold">{{ item.name }}</span>
          <span v-if="item.status !== 'normal'" class="ml-2 badge-info">{{ $t(`itemStatus.${item.status}`) }}</span>
          <span class="block text-xs text-ink-subtle">{{ item.sku }} · {{ item.qty }} × {{ f.money(item.unitPrice) }}</span>
        </span>
        <span class="font-semibold tnum">{{ f.money(item.lineTotal) }}</span>
      </li>
    </ul>

    <dl class="px-5 py-4 text-sm space-y-1 tnum">
      <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(order.subtotal) }}</dd></div>
      <div v-if="order.discount" class="flex justify-between"><dt class="text-ink-muted">{{ $t('order.discount') }}<span v-if="order.couponCode" class="ml-1.5 badge-success">🎟️ {{ order.couponCode }}</span></dt><dd>−{{ f.money(order.discount) }}</dd></div>
      <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt><dd>{{ f.money(order.shippingCost) }}</dd></div>
      <div class="flex justify-between text-base font-bold pt-2 border-t border-line"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(order.totalAmount) }}</dd></div>
    </dl>

    <div class="px-5 py-3 border-t border-line text-sm">
      <p class="text-ink-muted">{{ $t('order.ship_to') }}</p>
      <p>{{ order.recipientName }} · {{ order.contactPhone }}</p>
      <p class="text-ink-muted">{{ order.shippingAddress }}</p>
    </div>

    <!-- Payment: upload the transfer slip while the order waits for money -->
    <section v-if="order.status === 'pending_payment'" class="px-5 py-4 border-t border-line bg-surface-2/50 flex flex-col gap-3">
      <div v-if="order.slipStatus && order.slipStatus !== 'none'" class="flex items-center gap-2 text-sm">
        <StatusBadge :status="order.slipStatus" group="slipStatus" />
        <span v-if="order.slipStatus === 'rejected'" class="text-danger">{{ order.slipMessage || $t('slip.rejected_generic') }}</span>
      </div>
      <template v-if="order.slipStatus !== 'pending_review' && order.slipStatus !== 'verified'">
        <p class="text-sm">{{ $t('order.pay_hint', { amount: f.money(order.totalAmount) }) }}</p>
        <!-- Unpaid online bills give their stock back after the shop's hours -->
        <p v-if="deadline" class="rounded border border-warning-line bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">
          ⏰ {{ $t('order.pay_by', { time: f.dateTime(deadline) }) }}
        </p>
        <PaymentInfo />
        <label class="btn-primary self-start cursor-pointer">
          <AppIcon name="upload" class="h-4 w-4" />
          {{ uploading ? $t('common.saving') : $t('order.upload_slip') }}
          <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="uploading" @change="onFile" >
        </label>
      </template>
      <p v-else-if="order.slipStatus === 'pending_review'" class="text-sm text-ink-muted">{{ $t('order.slip_waiting') }}</p>
      <p v-if="uploadError" role="alert" class="text-sm text-danger">{{ uploadError }}</p>
      <button v-if="cancel && customerMayCancel(order)" type="button" class="btn-ghost self-start px-2 text-sm text-danger" :disabled="cancelling" @click="cancelOrder">
        {{ $t('order.cancel_mine') }}
      </button>
    </section>
  </article>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import PaymentInfo from './PaymentInfo.vue';
import { customerMayCancel, payBy, type Order } from '../../domain/models/Order';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useReorder } from '../../composables/useReorder';
import { getErrorMessage } from '../../utils/errors';

// cancel: given where the viewer may cancel (their own account, or a guest who gave the phone).
const props = defineProps<{ order: Order; upload: (file: File) => Promise<Order>; cancel?: () => Promise<Order> }>();
const emit = defineEmits<{ (e: 'updated', order: Order): void }>();
const { reorder, busy: reorderBusy } = useReorder();
const { t } = useI18n();
const dialog = useDialog();

// The shop's hours before an unpaid bill is cancelled by itself.
const cancelHours = ref(0);
onMounted(async () => {
  try {
    cancelHours.value = (await settingsRepository.getPayment()).unpaidCancelHours ?? 0;
  } catch {
    // No deadline shown; the bill itself is unaffected.
  }
});
const deadline = computed(() => payBy(props.order, cancelHours.value));

const cancelling = ref(false);
const cancelOrder = async () => {
  if (!props.cancel) return;
  const sure = await dialog.confirm({ message: t('order.cancel_mine_confirm', { orderNo: props.order.orderNo }), tone: 'danger' });
  if (!sure) return;
  cancelling.value = true;
  try {
    emit('updated', await props.cancel());
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    cancelling.value = false;
  }
};

const f = useFormat();
const uploading = ref(false);
const uploadError = ref('');

const onFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploading.value = true;
  uploadError.value = '';
  try {
    emit('updated', await props.upload(file));
  } catch (err) {
    uploadError.value = getErrorMessage(err);
  } finally {
    uploading.value = false;
  }
};
</script>
