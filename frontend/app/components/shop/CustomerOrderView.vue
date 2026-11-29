<template>
  <article class="panel overflow-hidden">
    <header class="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-line flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
      <div class="min-w-0">
        <p v-if="order.shopName" class="text-xs font-semibold text-primary-ink flex items-center gap-1 mb-0.5">
          <AppIcon name="store" class="h-3.5 w-3.5 shrink-0" />
          <NuxtLink v-if="order.shopSlug" :to="`/shop/${order.shopSlug}`" class="hover:underline truncate">{{ pick(order.shopName, order.shopNameEn) }}</NuxtLink>
          <span v-else class="truncate">{{ pick(order.shopName, order.shopNameEn) }}</span>
        </p>
        <p class="text-xs text-ink-subtle">{{ $t('order.order_no') }}</p>
        <p class="text-base sm:text-lg font-bold font-mono">{{ order.orderNo }}</p>
        <p class="text-xs text-ink-subtle">{{ f.dateTime(order.createdAt) }}</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <StatusBadge :status="order.status" class="h-8 sm:h-9 px-2.5 sm:px-3 rounded-md inline-flex items-center" />
        <a v-if="invoice" :href="`/invoice/${order.orderId}`" target="_blank" rel="noopener" class="btn-secondary h-8 sm:h-9 min-h-0 px-2.5 sm:px-3 text-xs sm:text-sm">
          <AppIcon name="list" class="h-4 w-4" />{{ $t('invoice.action') }}
        </a>
        <!-- Same lines again, at today's prices -->
        <button type="button" class="btn-secondary h-8 sm:h-9 min-h-0 px-2.5 sm:px-3 text-xs sm:text-sm" :disabled="reorderBusy" @click="reorder(order)">
          <AppIcon name="refresh" class="h-4 w-4" />{{ $t('reorder.button') }}
        </button>
      </div>
    </header>

    <!-- Shipping: courier and tracking number once the parcel has left -->
    <div v-if="order.courier" class="px-4 sm:px-5 py-2.5 sm:py-3 border-b border-line flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm">
      <span><span class="text-ink-muted">{{ $t('order.courier') }}:</span> <strong>{{ $t(`courier.${order.courier}`) }}</strong></span>
      <span v-if="order.destinationBranch"><span class="text-ink-muted">{{ $t('checkout.destination_branch') }}:</span> <strong>{{ order.destinationBranch }}</strong></span>
      <span v-if="order.trackingNo"><span class="text-ink-muted">{{ $t('order.tracking_no') }}:</span> <a v-if="courierLink(order)" :href="courierLink(order)!" target="_blank" rel="noopener noreferrer" class="font-mono font-bold text-primary-ink underline underline-offset-2 inline-flex items-center gap-1">{{ order.trackingNo }}<AppIcon name="external" class="h-3.5 w-3.5" /></a><strong v-else class="font-mono">{{ order.trackingNo }}</strong></span>
      <span v-if="order.paymentMethod === 'cod'" class="basis-full font-semibold" :class="order.paidAt ? 'text-success' : 'text-primary-ink'">
        {{ order.paidAt ? $t('cod.paid') : codAwaitingMoney(order) ? $t('cod.customer_due', { amount: f.money(order.totalAmount) }) : $t('cod.cod') }}
      </span>
    </div>

    <ul>
      <li v-for="item in order.items" :key="item.itemId" class="flex items-center gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-line text-sm">
        <span class="flex-1 min-w-0">
          <span class="font-semibold">{{ pick(item.name, item.nameEn) }}</span>
          <span v-if="item.status !== 'normal'" class="ml-2 badge-info">{{ $t(`itemStatus.${item.status}`) }}</span>
          <span class="block text-xs text-ink-subtle">{{ item.sku }} · {{ item.qty }} × {{ f.money(item.unitPrice) }}</span>
          <!-- Delivered: the customer's stars for this line, or a button to give them -->
          <span v-if="item.canReview" class="mt-1 flex flex-wrap items-center gap-2">
            <template v-if="item.myReview">
              <StarRating :value="item.myReview.rating" />
              <button type="button" class="text-xs font-semibold text-primary-ink hover:underline" @click="openReview(item)">{{ $t('reviews.edit') }}</button>
            </template>
            <button v-else type="button" class="btn-secondary h-7 px-2.5 text-xs" @click="openReview(item)">
              <AppIcon name="edit" class="h-3.5 w-3.5" />{{ $t('reviews.write') }}
            </button>
          </span>
        </span>
        <span class="font-semibold tnum">{{ f.money(item.lineTotal) }}</span>
      </li>
    </ul>

    <dl class="px-4 sm:px-5 py-3 sm:py-4 text-sm space-y-1.5 tnum">
      <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(order.subtotal) }}</dd></div>
      <div v-if="order.dealDiscount" class="flex justify-between"><dt class="text-ink-muted inline-flex items-center gap-1"><AppIcon name="gift" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ order.dealName }}</dt><dd>−{{ f.money(order.dealDiscount) }}</dd></div>
      <div v-if="(order.discount ?? 0) - (order.pointsDiscount ?? 0) - (order.dealDiscount ?? 0) > 0" class="flex justify-between"><dt class="text-ink-muted">{{ $t('order.discount') }}<span v-if="order.couponCode" class="ml-1.5 badge-success"><AppIcon name="ticket" class="h-3 w-3 inline-block align-[-2px] shrink-0" />{{ order.couponCode }}</span></dt><dd>−{{ f.money((order.discount ?? 0) - (order.pointsDiscount ?? 0) - (order.dealDiscount ?? 0)) }}</dd></div>
      <div v-if="order.pointsUsed" class="flex justify-between"><dt class="text-ink-muted">{{ $t('points.used_on_bill', { count: order.pointsUsed }) }}</dt><dd>−{{ f.money(order.pointsDiscount) }}</dd></div>
      <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt><dd>{{ f.money(order.shippingCost) }}</dd></div>
      <div class="flex justify-between text-base font-bold pt-2 border-t border-line"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(order.totalAmount) }}</dd></div>
    </dl>

    <div class="px-4 sm:px-5 py-3 border-t border-line text-sm space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-ink-muted">{{ $t('order.ship_to') }}</p>
        <button
          v-if="canEditDelivery && !editingDelivery"
          type="button"
          class="btn-secondary h-7 px-2.5 text-xs border-primary text-primary-ink"
          @click="openDeliveryEditor"
        >
          <AppIcon name="edit" class="h-3.5 w-3.5" />{{ $t('track.edit_delivery_btn') }}
        </button>
      </div>
      <template v-if="!editingDelivery">
        <p>{{ order.recipientName }} · {{ order.contactPhone }}</p>
        <p class="text-ink-muted">{{ order.shippingAddress }}</p>
      </template>

      <!-- Inline Courier & Delivery Branch Form for Facebook CF / Pending Payment orders -->
      <form
        v-else
        class="p-3.5 rounded-lg border border-primary/40 bg-surface-2/60 flex flex-col gap-3"
        @submit.prevent="saveDelivery"
      >
        <div>
          <p class="font-bold text-sm text-ink">{{ $t('track.delivery_title') }}</p>
          <p class="text-xs text-ink-muted">{{ $t('track.delivery_cf_hint') }}</p>
        </div>
        <div class="grid gap-2.5 sm:grid-cols-2">
          <label class="flex flex-col gap-1">
            <span class="text-xs font-semibold">{{ $t('checkout.recipient') }}</span>
            <input
              v-model.trim="deliveryForm.recipientName"
              class="input-field h-9 text-sm"
              required
              maxlength="150"
              :placeholder="$t('checkout.recipient')"
            >
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-xs font-semibold">{{ $t('checkout.phone') }}</span>
            <PhoneInput
              v-model="deliveryForm.contactPhone"
              input-class="h-9 text-sm"
              required
            />
          </label>
        </div>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold">{{ $t('order.courier') }}</span>
          <select v-model="deliveryForm.courier" class="input-field h-9 text-sm">
            <option v-for="r in shippingRates" :key="r.courier" :value="r.courier">
              {{ $t(`courier.${r.courier}`) }} · {{ f.money(shippingFee(r, totalPieces)) }}
            </option>
          </select>
        </label>

        <label v-if="deliveryForm.courier !== 'pickup'" class="flex flex-col gap-1">
          <span class="text-xs font-semibold">{{ $t('checkout.destination_branch') }}</span>
          <input
            v-model.trim="deliveryForm.destinationBranch"
            class="input-field h-9 text-sm"
            required
            maxlength="150"
            :placeholder="$t('checkout.destination_branch')"
          >
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold">{{ $t('order.ship_to') }}</span>
          <input
            v-model.trim="deliveryForm.shippingAddress"
            class="input-field h-9 text-sm"
            required
            maxlength="1000"
            :placeholder="$t('order.ship_to')"
          >
        </label>

        <FormError :message="deliveryError" />

        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            class="btn-secondary h-8 px-3 text-xs"
            :disabled="deliverySaving"
            @click="editingDelivery = false"
          ><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="btn-primary h-8 px-3 text-xs"
            :disabled="deliverySaving"
          >
            {{ deliverySaving ? $t('common.saving') : $t('track.save_delivery') }}
          </button>
        </div>
      </form>
    </div>

    <!-- Payment: upload the transfer slip while the order waits for money -->
    <!-- Goods brought back, and the money returned for them -->
    <ul v-if="order.returns?.length" class="border-t border-line divide-y divide-line">
      <li v-for="r in order.returns" :key="r.returnId" class="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{{ $t('returns.customer_line', { count: r.items.reduce((t, x) => t + x.qty, 0) }) }} <span class="text-xs text-ink-subtle tnum">· {{ f.dateTime(r.createdAt) }}</span></span>
        <span v-if="r.refundAmount" class="font-semibold text-success tnum">{{ $t('refund.customer_note', { amount: f.money(r.refundAmount) }) }}</span>
      </li>
    </ul>

    <!-- Cancelled after paying: how much the shop gave back -->
    <p v-if="order.status === 'cancelled' && order.refundAmount" class="px-5 py-3 border-t border-line text-sm font-semibold text-success">
      {{ $t('refund.customer_note', { amount: f.money(order.refundAmount) }) }}<template v-if="order.refundedAt"> · {{ f.dateTime(order.refundedAt) }}</template>
    </p>

    <section v-if="order.status === 'pending_payment' && order.paymentMethod === 'cod'" class="px-5 py-4 border-t border-line bg-surface-2/50 flex flex-col gap-3">
      <p class="text-sm">{{ $t('cod.customer_pending', { amount: f.money(order.totalAmount) }) }}</p>
      <button v-if="cancel && customerMayCancel(order)" type="button" class="btn-ghost self-start px-2 text-sm text-danger" :disabled="cancelling" @click="cancelOrder">
        {{ $t('order.cancel_mine') }}
      </button>
    </section>
    <section v-else-if="order.status === 'pending_payment'" class="px-5 py-4 border-t border-line bg-surface-2/50 flex flex-col gap-3">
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
        <PaymentInfo :shop-id="order.shopId" />
      </template>
      <p v-else-if="order.slipStatus === 'pending_review'" class="text-sm text-ink-muted">{{ $t('order.slip_waiting') }}</p>
      <FormError :message="uploadError" />
      <div
        v-if="(order.slipStatus !== 'pending_review' && order.slipStatus !== 'verified') || (cancel && customerMayCancel(order))"
        class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
      >
        <label
          v-if="order.slipStatus !== 'pending_review' && order.slipStatus !== 'verified'"
          class="btn-primary px-3 cursor-pointer justify-center"
        >
          <AppIcon name="upload" class="h-4 w-4 shrink-0" />
          <span class="truncate">{{ uploading ? $t('common.saving') : $t('order.upload_slip') }}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="uploading" @change="onFile" >
        </label>
        <button
          v-if="cancel && customerMayCancel(order)"
          type="button"
          class="btn-secondary px-3 text-danger border-danger-line hover:bg-danger-soft justify-center"
          :disabled="cancelling"
          @click="cancelOrder"
        >
          <span class="truncate">{{ $t('order.cancel_mine') }}</span>
        </button>
      </div>
    </section>
    <OrderShopActions :order="order" />
    <AppModal :open="!!reviewing" :title="$t('reviews.modal_title')" size="sm" @update:open="reviewing = null">
      <form v-if="reviewing" id="review-form" class="flex flex-col gap-4" @submit.prevent="saveReview">
        <p class="text-sm font-semibold">{{ pick(reviewing.name, reviewing.nameEn) }}</p>
        <div class="flex flex-col items-center gap-1">
          <StarRating v-model="reviewForm.rating" editable size="lg" />
          <span class="text-sm text-ink-muted h-5">{{ reviewForm.rating ? $t(`reviews.label_${reviewForm.rating}`) : '' }}</span>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('reviews.comment') }} <span class="font-normal text-ink-subtle">{{ $t('checkout.optional') }}</span></span>
          <textarea v-model="reviewForm.comment" rows="4" class="input-field" maxlength="1000" :placeholder="$t('reviews.comment_hint')" />
        </label>
        <FormError :message="reviewError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="reviewing = null"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="review-form" class="btn-primary" :disabled="!reviewForm.rating || reviewSaving"><AppIcon name="send" class="h-4 w-4" />{{ reviewSaving ? $t('common.saving') : $t('reviews.send') }}</button>
      </template>
    </AppModal>
  </article>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import PaymentInfo from './PaymentInfo.vue';
import { useTrackingLink } from '../../composables/useTrackingLink';
import { codAwaitingMoney, customerMayCancel, payBy, type Order, type OrderItem } from '../../domain/models/Order';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useReorder } from '../../composables/useReorder';
import { getErrorMessage } from '../../utils/errors';
import { useLocalized } from '../../composables/useLocalized';
import StarRating from './StarRating.vue';
import OrderShopActions from './OrderShopActions.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { shippingFee, type ShippingRate } from '../../domain/models/Catalog';

const { pick } = useLocalized();

// cancel: given where the viewer may cancel (their own account, or a guest who gave the phone).
const props = defineProps<{
  order: Order;
  /** Signed-in buyer's own bill: link to the printable invoice. */
  invoice?: boolean;
  upload: (file: File) => Promise<Order>;
  cancel?: () => Promise<Order>;
  updateDelivery?: (input: {
    courier: string;
    recipientName: string;
    contactPhone?: string;
    destinationBranch?: string;
    shippingAddress: string;
  }) => Promise<Order>;
}>();
const courierLink = useTrackingLink();
const emit = defineEmits<{ (e: 'updated', order: Order): void }>();

const shippingRates = ref<ShippingRate[]>([]);
const editingDelivery = ref(false);
const deliverySaving = ref(false);
const deliveryError = ref('');
const deliveryForm = reactive({
  courier: 'hal',
  recipientName: '',
  contactPhone: '',
  destinationBranch: '',
  shippingAddress: '',
});

const totalPieces = computed(() => props.order.items.reduce((sum, i) => sum + (i.qty || 0), 0));
const canEditDelivery = computed(
  () =>
    Boolean(props.updateDelivery) &&
    props.order.status === 'pending_payment' &&
    props.order.slipStatus !== 'pending_review' &&
    props.order.slipStatus !== 'verified',
);

const openDeliveryEditor = () => {
  const isCfPlaceholder = props.order.shippingAddress?.includes('Facebook Live');
  deliveryForm.courier = isCfPlaceholder && props.order.courier === 'pickup' ? 'hal' : (props.order.courier || 'hal');
  deliveryForm.recipientName = props.order.recipientName?.startsWith('ລູກຄ້າ Facebook CF')
    ? ''
    : (props.order.recipientName || '');
  deliveryForm.contactPhone = props.order.contactPhone || '';
  deliveryForm.destinationBranch = props.order.destinationBranch || '';
  deliveryForm.shippingAddress = isCfPlaceholder ? '' : (props.order.shippingAddress || '');
  deliveryError.value = '';
  editingDelivery.value = true;
};

const saveDelivery = async () => {
  if (!props.updateDelivery) return;
  deliverySaving.value = true;
  deliveryError.value = '';
  try {
    const saved = await props.updateDelivery({
      courier: deliveryForm.courier,
      recipientName: deliveryForm.recipientName,
      contactPhone: deliveryForm.contactPhone || undefined,
      destinationBranch: deliveryForm.courier === 'pickup' ? undefined : deliveryForm.destinationBranch,
      shippingAddress:
        deliveryForm.courier === 'pickup'
          ? (deliveryForm.shippingAddress || 'ຮັບເອງໜ້າຮ້ານ')
          : deliveryForm.shippingAddress,
    });
    editingDelivery.value = false;
    emit('updated', saved);
    void dialog.success(t('track.delivery_saved'));
  } catch (err) {
    deliveryError.value = getErrorMessage(err);
  } finally {
    deliverySaving.value = false;
  }
};

// Reviewing a delivered line: stars required, words optional; sending again edits it.
const reviewing = ref<OrderItem | null>(null);
const reviewForm = reactive({ rating: 0, comment: '' });
const reviewSaving = ref(false);
const reviewError = ref('');
const openReview = (item: OrderItem) => {
  reviewing.value = item;
  Object.assign(reviewForm, { rating: item.myReview?.rating ?? 0, comment: item.myReview?.comment ?? '' });
  reviewError.value = '';
};
const saveReview = async () => {
  const item = reviewing.value;
  if (!item || !reviewForm.rating) return;
  reviewSaving.value = true;
  reviewError.value = '';
  try {
    const saved = await catalogRepository.saveReview(item.itemId, { rating: reviewForm.rating, comment: reviewForm.comment.trim() || undefined });
    emit('updated', { ...props.order, items: props.order.items.map((i) => (i.itemId === item.itemId ? { ...i, myReview: saved } : i)) });
    reviewing.value = null;
    void dialog.success(t('reviews.thanks'));
  } catch (err) {
    reviewError.value = getErrorMessage(err);
  } finally {
    reviewSaving.value = false;
  }
};
const { reorder, busy: reorderBusy } = useReorder();
const { t } = useI18n();
const dialog = useDialog();

// The shop's hours before an unpaid bill is cancelled by itself.
const cancelHours = ref(0);
onMounted(async () => {
  if (canEditDelivery.value && props.order.shippingAddress?.includes('Facebook Live')) {
    openDeliveryEditor();
  }
  try {
    const [payment, rates] = await Promise.all([
      settingsRepository.getPayment().catch(() => ({ unpaidCancelHours: 0 })),
      catalogRepository.getShippingRates().catch(() => [] as ShippingRate[]),
    ]);
    cancelHours.value = payment.unpaidCancelHours ?? 0;
    shippingRates.value = rates;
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
