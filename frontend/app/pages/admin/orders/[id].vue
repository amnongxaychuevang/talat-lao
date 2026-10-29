<template>
  <div class="flex flex-col gap-5 page-enter">
    <NuxtLink to="/admin/orders" class="btn-ghost self-start px-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('nav.orders') }}</NuxtLink>

    <LoadingSpinner v-if="!order && !error" />
    <p v-else-if="!order" class="panel p-6 text-center text-danger">{{ error }}</p>
    <template v-else>
      <PageHeader :title="order.orderNo" :subtitle="`${f.dateTime(order.createdAt)} · ${$t(order.channel === 'staff' ? 'order.channel_staff' : 'order.channel_online')}${order.createdBy ? ' · ' + order.createdBy : ''}`">
        <StatusBadge :status="order.status" />
        <button
          v-for="s in order.nextStatuses ?? []"
          :key="s"
          type="button"
          :class="s === 'cancelled' || s === 'pack_failed' ? 'btn-danger' : s === 'pending_payment' ? 'btn-secondary' : 'btn-primary'"
          :disabled="busy"
          @click="moveTo(s)"
        >{{ $t(`orderAction.${s}`) }}</button>
        <button v-if="authStore.isAdmin" type="button" class="btn-ghost text-danger" :disabled="busy" @click="remove">
          <AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}
        </button>
      </PageHeader>

      <div class="grid gap-5 xl:grid-cols-[1fr_22rem] items-start">
        <!-- ── Bill ─────────────────────────────────────── -->
        <section class="panel overflow-hidden">
          <header class="px-5 py-3 border-b border-line flex items-center justify-between gap-3">
            <h2 class="font-bold">{{ $t('bill.title') }}</h2>
            <span v-if="!editable" class="text-xs text-ink-subtle">{{ $t('bill.locked') }}</span>
          </header>

          <div class="overflow-x-auto">
            <table class="data-table w-full min-w-max">
              <thead>
                <tr>
                  <th>{{ $t('product.sku') }}</th>
                  <th>{{ $t('product.name') }}</th>
                  <th class="w-24 text-right">{{ $t('order.qty') }}</th>
                  <th class="w-28 text-right">{{ $t('bill.unit_price') }}</th>
                  <th class="w-32">{{ $t('bill.line_status') }}</th>
                  <th>{{ $t('bill.line_note') }}</th>
                  <th class="text-right">{{ $t('bill.line_total') }}</th>
                  <th v-if="authStore.isAdmin" class="text-right">{{ $t('bill.line_cost') }}</th>
                  <th v-if="editable" class="w-20" />
                </tr>
              </thead>
              <tbody>
                <tr v-for="(line, i) in lines" :key="line.key">
                  <td class="font-mono text-xs">{{ line.sku }}</td>
                  <td>{{ line.name }}</td>
                  <td class="text-right">
                    <input v-if="editable" v-model.number="line.qty" type="number" min="1" class="input-field w-20 text-right tnum" >
                    <span v-else class="tnum">{{ line.qty }}</span>
                  </td>
                  <td class="text-right">
                    <input v-if="editable" v-model.number="line.unitPrice" type="number" min="0" step="0.01" class="input-field w-24 text-right tnum" :placeholder="$t('bill.auto_price')" >
                    <span v-else class="tnum">{{ f.baht(line.unitPrice) }}</span>
                  </td>
                  <td>
                    <select v-if="editable" v-model="line.status" class="input-field">
                      <option v-for="s in ITEM_STATUSES" :key="s" :value="s">{{ $t(`itemStatus.${s}`) }}</option>
                    </select>
                    <span v-else-if="line.status !== 'normal'" class="badge-info">{{ $t(`itemStatus.${line.status}`) }}</span>
                  </td>
                  <td>
                    <input v-if="editable" v-model="line.note" class="input-field min-w-32" maxlength="255" >
                    <span v-else class="text-xs text-ink-muted">{{ line.note }}</span>
                  </td>
                  <td class="text-right tnum font-semibold">{{ f.baht(previewLine(line)) }}</td>
                  <td v-if="authStore.isAdmin" class="text-right tnum text-ink-muted">{{ line.costPrice !== undefined ? f.baht(line.costPrice * line.qty) : '—' }}</td>
                  <td v-if="editable" class="whitespace-nowrap">
                    <button type="button" class="btn-ghost px-1.5" :title="$t('bill.add_freebie')" :aria-label="$t('bill.add_freebie')" @click="addFreebie(line)">
                      <AppIcon name="plus" class="h-4 w-4" />
                    </button>
                    <button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" :disabled="lines.length === 1" @click="lines.splice(i, 1)">
                      <AppIcon name="trash" class="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="editable" class="px-5 py-3 border-t border-line">
            <ProductPicker :placeholder="$t('bill.add_product')" @pick="addProduct" />
          </div>

          <!-- Totals and bill-level fields -->
          <div class="px-5 py-4 border-t border-line grid gap-4 md:grid-cols-2">
            <div class="flex flex-col gap-3">
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">{{ $t('bill.staff_note') }}</span>
                <textarea v-model="bill.staffNote" rows="2" class="input-field" :disabled="!editable" maxlength="1000" :placeholder="$t('bill.staff_note_hint')" />
              </label>
              <p v-if="order.note" class="text-sm"><span class="text-ink-muted">{{ $t('bill.customer_note') }}:</span> {{ order.note }}</p>
            </div>
            <dl class="text-sm space-y-2 tnum">
              <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.baht(previewSubtotal) }}</dd></div>
              <div class="flex justify-between items-center gap-2">
                <dt class="text-ink-muted">{{ $t('order.discount') }}</dt>
                <dd><input v-model.number="bill.discount" type="number" min="0" step="0.01" class="input-field w-28 text-right tnum" :disabled="!editable" ></dd>
              </div>
              <div class="flex justify-between items-center gap-2">
                <dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt>
                <dd><input v-model.number="bill.shippingCost" type="number" min="0" step="0.01" class="input-field w-28 text-right tnum" :disabled="!editable" ></dd>
              </div>
              <div class="flex justify-between text-base font-bold pt-2 border-t border-line">
                <dt>{{ $t('checkout.total') }}</dt>
                <dd class="text-primary-ink">{{ f.baht(Math.max(0, previewSubtotal - (bill.discount || 0)) + (bill.shippingCost || 0)) }}</dd>
              </div>
              <template v-if="authStore.isAdmin && order.totalCost !== undefined">
                <div class="flex justify-between text-ink-muted"><dt>{{ $t('order.total_cost') }}</dt><dd>{{ f.baht(order.totalCost) }}</dd></div>
                <div class="flex justify-between font-semibold" :class="(order.profit ?? 0) < 0 ? 'text-danger' : 'text-success'">
                  <dt>{{ $t('order.profit_no_shipping') }}</dt><dd>{{ f.baht(order.profit) }}</dd>
                </div>
              </template>
            </dl>
          </div>

          <footer v-if="editable" class="px-5 py-3 border-t border-line bg-surface-2/50 flex items-center justify-end gap-2">
            <p v-if="saveError" role="alert" class="mr-auto text-sm text-danger">{{ saveError }}</p>
            <button type="button" class="btn-secondary" :disabled="busy" @click="reset">{{ $t('common.reset') }}</button>
            <button type="button" class="btn-primary" :disabled="busy" @click="saveBill">{{ busy ? $t('common.saving') : $t('bill.save') }}</button>
          </footer>
        </section>

        <!-- ── Side: delivery, slip ─────────────────────── -->
        <div class="flex flex-col gap-5">
          <section class="panel p-5 flex flex-col gap-3">
            <h2 class="font-bold">{{ $t('checkout.delivery') }}</h2>
            <label class="flex flex-col gap-1.5">
              <span class="text-xs font-semibold text-ink-muted">{{ $t('checkout.recipient') }}</span>
              <input v-model="bill.recipientName" class="input-field" :disabled="!editable" maxlength="150" >
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-xs font-semibold text-ink-muted">{{ $t('checkout.phone') }}</span>
              <input v-model="bill.contactPhone" class="input-field tnum" :disabled="!editable" maxlength="20" >
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-xs font-semibold text-ink-muted">{{ $t('order.ship_to') }}</span>
              <textarea v-model="bill.shippingAddress" rows="3" class="input-field" :disabled="!editable" maxlength="1000" />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-xs font-semibold text-ink-muted">{{ $t('order.courier') }}</span>
              <select v-model="bill.courier" class="input-field" :disabled="!editable">
                <option v-for="c in COURIERS" :key="c" :value="c">{{ $t(`courier.${c}`) }}</option>
              </select>
            </label>
            <p v-if="order.trackingNo" class="text-sm"><span class="text-ink-muted">{{ $t('order.tracking_no') }}:</span> <strong class="font-mono">{{ order.trackingNo }}</strong></p>
            <p v-if="order.customer" class="text-sm">
              <span class="text-ink-muted">{{ $t('order.customer') }}:</span>
              <NuxtLink :to="`/admin/customers/${order.customer.userId}`" class="font-semibold text-primary-ink">{{ order.customer.fullName || order.customer.username }}</NuxtLink>
            </p>
            <p v-else class="text-sm text-ink-muted">{{ $t('order.guest') }}</p>
          </section>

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
                <div v-if="order.slipAmount != null" class="flex justify-between"><dt class="text-ink-muted">{{ $t('slip.amount') }}</dt><dd class="tnum">{{ f.baht(order.slipAmount) }}</dd></div>
                <div v-if="order.paymentRef" class="flex justify-between gap-2"><dt class="text-ink-muted">{{ $t('slip.ref') }}</dt><dd class="font-mono text-xs truncate">{{ order.paymentRef }}</dd></div>
                <div v-if="order.slipMessage"><dd class="text-xs text-ink-muted">{{ order.slipMessage }}</dd></div>
              </dl>
              <div v-if="order.status === 'pending_payment' && order.slipStatus === 'pending_review'" class="flex gap-2">
                <button type="button" class="btn-primary flex-1" :disabled="busy" @click="moveTo('paid')"><AppIcon name="check" class="h-4 w-4" />{{ $t('slip.accept') }}</button>
                <button type="button" class="btn-danger flex-1" :disabled="busy" @click="openReject">{{ $t('slip.reject') }}</button>
              </div>
            </template>
          </section>
        </div>
      </div>
    </template>

    <!-- Reject a slip: the reason is shown to the customer, who can send another -->
    <AppModal v-model:open="rejectOpen" :title="$t('slip.reject')" :subtitle="order?.orderNo" size="md">
      <form id="reject-form" class="flex flex-col gap-3" @submit.prevent="rejectSlip">
        <img v-if="slipUrl" :src="slipUrl" :alt="$t('order.slip')" class="rounded border border-line max-h-56 mx-auto">
        <p class="text-sm text-ink-muted">{{ $t('slip.reject_reason') }}</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="r in REJECT_REASONS" :key="r" type="button" :class="['px-3 h-8 rounded-full border text-xs font-semibold', rejectReason === $t(`slipReject.${r}`) ? 'bg-primary text-white border-primary' : 'bg-surface border-line-strong text-ink hover:bg-surface-2']" @click="rejectReason = $t(`slipReject.${r}`)">
            {{ $t(`slipReject.${r}`) }}
          </button>
        </div>
        <textarea v-model.trim="rejectReason" rows="3" class="input-field" maxlength="255" :aria-label="$t('slip.reject_reason')" />
        <p v-if="rejectError" role="alert" class="text-sm text-danger">{{ rejectError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="rejectOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="reject-form" class="btn-danger" :disabled="busy">{{ busy ? $t('common.saving') : $t('slip.reject') }}</button>
      </template>
    </AppModal>

    <!-- Tracking number when the parcel leaves -->
    <AppModal v-model:open="shipOpen" :title="$t('orderAction.shipped')" size="sm">
      <form id="ship-form" @submit.prevent="ship">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.tracking_no') }}</span>
          <input v-model.trim="trackingNo" class="input-field font-mono" required maxlength="60" autofocus >
        </label>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="shipOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="ship-form" class="btn-primary" :disabled="busy">{{ $t('common.confirm') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../../components/admin/ProductPicker.vue';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import { EDITABLE_STATUSES, ITEM_STATUSES, type Order, type OrderItemStatus, type OrderStatus } from '../../../domain/models/Order';
import type { Courier, Product } from '../../../domain/models/Catalog';
import { useAuthStore } from '../../../application/stores/auth';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

interface EditLine {
  key: string;
  itemId?: number;
  productId: number;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number | '' | undefined;
  status: OrderItemStatus;
  note: string;
  costPrice?: number;
}

const COURIERS: Courier[] = ['jt', 'flash', 'kerry', 'pickup'];
const UNCHARGED: OrderItemStatus[] = ['freebie', 'claim'];

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const orderId = Number(route.params.id);

const order = ref<Order | null>(null);
const lines = ref<EditLine[]>([]);
const bill = reactive({ discount: 0, shippingCost: 0, staffNote: '', recipientName: '', contactPhone: '', shippingAddress: '', courier: 'jt' as Courier });
const error = ref('');
const saveError = ref('');
const busy = ref(false);
const slipUrl = ref<string | null>(null);
const shipOpen = ref(false);
const trackingNo = ref('');
let keySeq = 0;

const editable = computed(() => !!order.value && EDITABLE_STATUSES.includes(order.value.status) && (authStore.role === 'admin' || authStore.role === 'employee'));

const previewLine = (line: EditLine) => (UNCHARGED.includes(line.status) ? 0 : (Number(line.unitPrice) || 0) * (line.qty || 0));
const previewSubtotal = computed(() => lines.value.reduce((t, l) => t + previewLine(l), 0));

const reset = () => {
  const o = order.value;
  if (!o) return;
  lines.value = o.items.map((i) => ({
    key: `i${i.itemId}`, itemId: i.itemId, productId: i.productId, sku: i.sku, name: i.name,
    qty: i.qty, unitPrice: i.unitPrice, status: i.status, note: i.note ?? '', costPrice: i.costPrice,
  }));
  Object.assign(bill, {
    discount: o.discount ?? 0, shippingCost: o.shippingCost ?? 0, staffNote: o.staffNote ?? '',
    recipientName: o.recipientName, contactPhone: o.contactPhone, shippingAddress: o.shippingAddress, courier: o.courier ?? 'jt',
  });
  saveError.value = '';
};

const load = async () => {
  try {
    order.value = await orderRepository.getOrder(orderId);
    reset();
  } catch (err) {
    error.value = getErrorMessage(err);
  }
};

const addProduct = (p: Product) => {
  lines.value.push({ key: `n${++keySeq}`, productId: p.productId, sku: p.sku, name: p.name, qty: 1, unitPrice: undefined, status: 'normal', note: '' });
};

// Promotion helper, e.g. "buy 3 get 1": one more piece of the same product, free.
const addFreebie = (line: EditLine) => {
  lines.value.push({ key: `n${++keySeq}`, productId: line.productId, sku: line.sku, name: line.name, qty: 1, unitPrice: 0, status: 'freebie', note: '' });
};

const saveBill = async () => {
  if (!order.value) return;
  busy.value = true;
  saveError.value = '';
  try {
    order.value = await orderRepository.updateBill(orderId, {
      items: lines.value.map((l) => ({
        itemId: l.itemId, productId: l.productId, qty: l.qty, status: l.status, note: l.note || undefined,
        unitPrice: l.unitPrice === '' || l.unitPrice === undefined ? undefined : Number(l.unitPrice),
      })),
      discount: Number(bill.discount) || 0,
      shippingCost: Number(bill.shippingCost) || 0,
      courier: bill.courier !== order.value.courier ? bill.courier : undefined,
      staffNote: bill.staffNote,
      recipientName: bill.recipientName,
      contactPhone: bill.contactPhone,
      shippingAddress: bill.shippingAddress,
    });
    reset();
    void dialog.success(t('common.saved'));
  } catch (err) {
    saveError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const changeStatus = async (status: OrderStatus, tracking?: string) => {
  busy.value = true;
  try {
    order.value = await orderRepository.changeStatus(orderId, status, tracking);
    reset();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
};

const moveTo = async (status: OrderStatus) => {
  if (status === 'shipped') {
    trackingNo.value = order.value?.trackingNo ?? '';
    shipOpen.value = true;
    return;
  }
  if (status === 'cancelled' || status === 'confirmed') {
    const ok = await dialog.confirm({
      message: t(status === 'cancelled' ? 'orderAction.cancel_confirm' : 'orderAction.confirm_confirm'),
      tone: status === 'cancelled' ? 'danger' : 'primary',
    });
    if (!ok) return;
  }
  await changeStatus(status);
};

const ship = async () => {
  shipOpen.value = false;
  await changeStatus('shipped', trackingNo.value);
};

// Common reasons one tap away; the text stays editable.
const REJECT_REASONS = ['amount', 'unreadable', 'wrong_account', 'duplicate'] as const;
const rejectOpen = ref(false);
const rejectReason = ref('');
const rejectError = ref('');

const openReject = async () => {
  rejectReason.value = '';
  rejectError.value = '';
  rejectOpen.value = true;
  if (!slipUrl.value) await showSlip();
};

const rejectSlip = async () => {
  busy.value = true;
  rejectError.value = '';
  try {
    order.value = await orderRepository.rejectSlip(orderId, rejectReason.value || undefined);
    rejectOpen.value = false;
  } catch (err) {
    rejectError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const showSlip = async () => {
  try {
    slipUrl.value = await orderRepository.getSlipObjectUrl(orderId);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

const remove = async () => {
  const ok = await dialog.confirm({
    message: t('order.delete_confirm', { orderNo: order.value?.orderNo }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => orderRepository.deleteOrder(orderId),
  });
  if (ok) await router.push('/admin/orders');
};

onMounted(load);
onBeforeUnmount(() => slipUrl.value && URL.revokeObjectURL(slipUrl.value));
</script>
