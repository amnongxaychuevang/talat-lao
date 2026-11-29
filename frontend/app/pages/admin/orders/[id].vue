<template>
  <div class="flex flex-col gap-5 page-enter">
    <NuxtLink to="/admin/orders" class="btn-ghost self-start px-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('nav.orders') }}</NuxtLink>

    <LoadingSpinner v-if="!order && !error" />
    <ErrorState v-else-if="!order" class="panel" :message="error" retry @retry="load" />
    <template v-else>
      <!-- Someone else changed this bill while it was being edited here: nothing typed is thrown away -->
      <div v-if="changedElsewhere" class="rounded border border-warning bg-warning-soft px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
        <span class="font-semibold">{{ $t('bill.changed_elsewhere') }}</span>
        <button type="button" class="btn-secondary" @click="load"><AppIcon name="refresh" class="h-4 w-4" />{{ $t('bill.load_latest') }}</button>
      </div>
      <PageHeader :title="order.orderNo" :subtitle="`${f.dateTime(order.createdAt)} · ${$t(order.channel === 'staff' ? 'order.channel_staff' : 'order.channel_online')}${order.createdBy ? ' · ' + order.createdBy : ''}`">
        <StatusBadge :status="order.status" class="h-9 px-3.5 text-sm rounded" />
        <span v-if="order.paymentMethod === 'cod'" :class="[order.paidAt ? 'badge-success' : 'badge-warning', 'h-9 px-3.5 text-sm rounded']">{{ order.paidAt ? $t('cod.badge_paid') : $t('cod.badge') }}</span>
        <WhatsAppButton :order="order" />
        <a :href="`/admin/receipt/${order.orderId}?print=1`" target="_blank" rel="noopener" class="btn-secondary"><AppIcon name="print" class="h-4 w-4" />{{ $t('receipt.action') }}</a>
        <a :href="`/invoice/${order.orderId}`" target="_blank" rel="noopener" class="btn-secondary"><AppIcon name="list" class="h-4 w-4" />{{ $t('invoice.action') }}</a>
        <a :href="`/admin/orders/ship-label/${order.orderId}`" target="_blank" rel="noopener" class="btn-secondary"><AppIcon name="truck" class="h-4 w-4" />{{ $t('label.print_label') }}</a>
        <button v-if="order.canCollectCod" type="button" class="btn-primary" :disabled="busy" @click="collectCod">
          <AppIcon name="check" class="h-4 w-4" />{{ $t('cod.collect') }}
        </button>
        <button
          v-for="s in order.nextStatuses ?? []"
          :key="s"
          type="button"
          :class="s === 'cancelled' || s === 'pack_failed' ? 'btn-danger' : s === 'pending_payment' ? 'btn-secondary' : 'btn-primary'"
          :disabled="busy"
          @click="moveTo(s)"
        >{{ $t(`orderAction.${s}`) }}</button>
        <button v-if="order.canReturn" type="button" class="btn-secondary" :disabled="busy" @click="openReturn">
          <AppIcon name="back" class="h-4 w-4" />{{ $t('returns.action') }}
        </button>
        <button v-if="authStore.isAdmin" type="button" class="btn-danger" :disabled="busy" @click="remove">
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
                    <input v-if="editable" v-model.number="line.qty" type="number" min="1" class="input-field !w-20 text-right tnum ml-auto" >
                    <span v-else class="tnum">{{ line.qty }}</span>
                  </td>
                  <td class="text-right">
                    <input v-if="editable" v-model.number="line.unitPrice" type="number" min="0" step="0.01" class="input-field !w-24 text-right tnum ml-auto" :placeholder="$t('bill.auto_price')" >
                    <span v-else class="tnum">{{ f.money(line.unitPrice) }}</span>
                  </td>
                  <td>
                    <select v-if="editable" v-model="line.status" class="input-field !w-28">
                      <option v-for="s in ITEM_STATUSES" :key="s" :value="s">{{ $t(`itemStatus.${s}`) }}</option>
                    </select>
                    <span v-else-if="line.status !== 'normal'" class="badge-info">{{ $t(`itemStatus.${line.status}`) }}</span>
                  </td>
                  <td>
                    <input v-if="editable" v-model="line.note" class="input-field !w-40" maxlength="255" >
                    <span v-else class="text-xs text-ink-muted">{{ line.note }}</span>
                  </td>
                  <td class="text-right tnum font-semibold">{{ f.money(previewLine(line)) }}</td>
                  <td v-if="authStore.isAdmin" class="text-right tnum text-ink-muted">{{ line.costPrice !== undefined ? f.money(line.costPrice * line.qty) : '—' }}</td>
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
              <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(previewSubtotal) }}</dd></div>
              <div class="flex justify-between items-center gap-2">
                <dt class="text-ink-muted">{{ $t('order.discount') }}<span v-if="order.couponCode" class="ml-1.5 badge-success inline-flex items-center gap-1"><AppIcon name="ticket" class="h-3 w-3 inline-block align-[-2px] shrink-0" />{{ order.couponCode }}</span></dt>
                <dd><input v-model.number="bill.discount" type="number" min="0" step="0.01" class="input-field !w-28 !h-8 !text-xs text-right tnum" :disabled="!editable" ></dd>
              </div>
              <!-- Part of the discount came from the customer's loyalty points -->
              <p v-if="order.dealDiscount" class="-mt-1 text-right text-xs text-ink-subtle"><AppIcon name="gift" class="h-3 w-3 inline-block align-[-2px] shrink-0" /> {{ order.dealName }} · −{{ f.money(order.dealDiscount) }}</p>
              <p v-if="order.source === 'facebook_cf'" class="-mt-1 text-right text-xs text-ink-subtle">{{ $t('live.from_cf') }}</p>
              <p v-if="order.pointsUsed" class="-mt-1 text-right text-xs text-ink-subtle">{{ $t('points.used_on_bill', { count: f.number(order.pointsUsed) }) }} · −{{ f.money(order.pointsDiscount) }}</p>
              <div class="flex justify-between items-center gap-2">
                <dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt>
                <dd><input v-model.number="bill.shippingCost" type="number" min="0" step="0.01" class="input-field !w-28 !h-8 !text-xs text-right tnum" :disabled="!editable" ></dd>
              </div>
              <div class="flex justify-between text-base font-bold pt-2 border-t border-line">
                <dt>{{ $t('checkout.total') }}</dt>
                <dd class="text-primary-ink">{{ f.money(Math.max(0, previewSubtotal - (bill.discount || 0)) + (bill.shippingCost || 0)) }}</dd>
              </div>
              <!-- Cancelled after payment: what went back to the customer -->
              <div v-if="order.refundAmount != null" class="flex justify-between font-semibold text-danger">
                <dt>{{ $t('refund.refunded') }}<span v-if="order.refundedAt" class="ml-1.5 font-normal text-xs text-ink-subtle">{{ f.dateTime(order.refundedAt) }}</span></dt>
                <dd>-{{ f.money(order.refundAmount) }}</dd>
              </div>
              <p v-if="order.refundNote" class="text-xs text-ink-muted">{{ order.refundNote }}</p>
              <template v-if="authStore.isAdmin && order.totalCost !== undefined">
                <div class="flex justify-between text-ink-muted"><dt>{{ $t('order.total_cost') }}</dt><dd>{{ f.money(order.totalCost) }}</dd></div>
                <div class="flex justify-between font-semibold" :class="(order.profit ?? 0) < 0 ? 'text-danger' : 'text-success'">
                  <dt>{{ $t('order.profit_no_shipping') }}</dt><dd>{{ f.money(order.profit) }}</dd>
                </div>
              </template>
            </dl>
          </div>

          <footer v-if="editable" class="px-5 py-3 border-t border-line bg-surface-2/50 flex items-center justify-end gap-2">
            <FormError class="mr-auto" :message="saveError" />
            <button type="button" class="btn-secondary" :disabled="busy" @click="reset"><AppIcon name="refresh" class="h-4 w-4" />{{ $t('common.reset') }}</button>
            <button type="button" class="btn-primary" :disabled="busy" @click="saveBill"><AppIcon name="check" class="h-4 w-4" />{{ busy ? $t('common.saving') : $t('bill.save') }}</button>
          </footer>

          <!-- Goods brought back after delivery -->
          <div v-if="order.returns?.length" class="border-t border-line">
            <h3 class="px-5 py-2.5 text-sm font-bold">{{ $t('returns.history') }}</h3>
            <ul class="divide-y divide-line">
              <li v-for="r in order.returns" :key="r.returnId" class="px-5 py-2.5 flex flex-col gap-1 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-mono font-semibold">{{ r.returnNo }}</span>
                  <span class="text-xs text-ink-subtle tnum">{{ f.dateTime(r.createdAt) }}<template v-if="r.createdBy"> · {{ r.createdBy }}</template></span>
                </div>
                <ul class="flex flex-col gap-0.5">
                  <li v-for="x in r.items" :key="x.orderItemId" class="flex items-center justify-between gap-2">
                    <span class="truncate">{{ itemName(x.orderItemId) }} × {{ x.qty }}</span>
                    <span :class="x.restock ? 'badge-success' : 'badge-danger'">{{ x.restock ? $t('returns.restock') : $t('returns.damaged') }}</span>
                  </li>
                </ul>
                <p class="flex justify-between font-semibold" :class="r.refundAmount ? 'text-danger' : 'text-ink-muted'">
                  <span>{{ $t('refund.refunded') }}</span><span class="tnum">{{ r.refundAmount ? '-' : '' }}{{ f.money(r.refundAmount) }}</span>
                </p>
                <p v-if="r.note" class="text-xs text-ink-muted">{{ r.note }}</p>
              </li>
            </ul>
          </div>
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
            <label v-if="bill.courier !== 'pickup'" class="flex flex-col gap-1.5">
              <span class="text-xs font-semibold text-ink-muted">{{ $t('checkout.destination_branch') }}</span>
              <input v-model="bill.destinationBranch" class="input-field" :disabled="!editable" maxlength="150" >
            </label>
            <p v-if="order.contactEmail" class="text-sm break-all"><span class="text-ink-muted">{{ $t('checkout.email') }}:</span> {{ order.contactEmail }}</p>
            <p v-if="order.trackingNo" class="text-sm"><span class="text-ink-muted">{{ $t('order.tracking_no') }}:</span> <a v-if="courierLink(order)" :href="courierLink(order)!" target="_blank" rel="noopener noreferrer" class="font-mono font-bold text-primary-ink underline underline-offset-2 inline-flex items-center gap-1">{{ order.trackingNo }}<AppIcon name="external" class="h-3.5 w-3.5" /></a><strong v-else class="font-mono">{{ order.trackingNo }}</strong></p>
            <p v-if="order.customer" class="text-sm">
              <span class="text-ink-muted">{{ $t('order.customer') }}:</span>
              <NuxtLink :to="`/admin/customers/${order.customer.userId}`" class="font-semibold text-primary-ink">{{ order.customer.fullName || order.customer.username }}</NuxtLink>
            </p>
            <p v-else class="text-sm text-ink-muted">{{ $t('order.guest') }}</p>
          </section>

          <SlipReview v-if="order.paymentMethod !== 'cod'" :order="order" :busy="busy" @accept="moveTo('paid')" @rejected="order = $event" />
        </div>
      </div>
    </template>

    <!-- Goods back after delivery: how many of each line, back on the shelf or damaged, and the refund -->
    <AppModal v-model:open="returnOpen" :title="$t('returns.title')" size="lg">
      <form id="return-form" class="flex flex-col gap-4" @submit.prevent="saveReturn">
        <div class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th>{{ $t('product.name') }}</th>
                <th class="text-right">{{ $t('returns.sold') }}</th>
                <th class="w-24 text-right">{{ $t('returns.qty') }}</th>
                <th class="w-48">{{ $t('returns.condition') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in returnLines" :key="l.itemId">
                <td>
                  <span class="block">{{ l.name }}</span>
                  <span class="block font-mono text-[11px] text-ink-subtle">{{ l.sku }}<template v-if="l.status !== 'normal'"> · {{ $t(`itemStatus.${l.status}`) }}</template></span>
                </td>
                <td class="text-right tnum">{{ l.left }} / {{ l.sold }}</td>
                <td class="text-right"><input v-model.number="l.qty" type="number" min="0" :max="l.left" class="input-field !w-20 text-right tnum ml-auto" :disabled="!l.left" ></td>
                <td>
                  <select v-model="l.restock" class="input-field !w-40" :disabled="!l.left" :aria-label="$t('returns.condition')">
                    <option :value="true">{{ $t('returns.restock') }}</option>
                    <option :value="false">{{ $t('returns.damaged') }}</option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('refund.amount') }}</span>
            <input v-model.number="returnForm.refund" type="number" min="0" :max="refundRoom" step="0.01" class="input-field text-right tnum" required >
            <span class="text-xs text-ink-subtle">{{ $t('returns.refund_hint', { value: f.money(returnValue), max: f.money(refundRoom) }) }}</span>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('refund.note') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="returnForm.note" class="input-field" maxlength="255" :placeholder="$t('returns.note_hint')" >
          </label>
        </div>
        <FormError :message="returnError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="returnOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="return-form" class="btn-primary" :disabled="busy || !returnLines.some((l) => l.qty > 0)">{{ $t('returns.save') }}</button>
      </template>
    </AppModal>

    <!-- Cancelling a bill the shop was already paid for: how much goes back to the customer -->
    <AppModal v-model:open="refundOpen" :title="$t('refund.title')" size="sm">
      <form id="refund-form" class="flex flex-col gap-3" @submit.prevent="confirmRefund">
        <p class="text-sm text-ink-muted">{{ $t('refund.hint', { amount: f.money(order?.totalAmount ?? 0) }) }}</p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('refund.amount') }}</span>
          <input v-model.number="refund.amount" type="number" min="0" :max="order?.totalAmount ?? 0" step="0.01" class="input-field text-right tnum" required >
          <span class="text-xs text-ink-subtle">{{ $t('refund.amount_hint') }}</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('refund.note') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
          <input v-model.trim="refund.note" class="input-field" maxlength="255" :placeholder="$t('refund.note_hint')" >
        </label>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="refundOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="refund-form" class="btn-danger" :disabled="busy"><AppIcon name="check" class="h-4 w-4" />{{ $t('refund.confirm') }}</button>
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
        <button type="button" class="btn-secondary" @click="shipOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="ship-form" class="btn-primary" :disabled="busy"><AppIcon name="check" class="h-4 w-4" />{{ $t('common.confirm') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../../components/admin/ProductPicker.vue';
import SlipReview from '../../../components/admin/SlipReview.vue';
import { useTrackingLink } from '../../../composables/useTrackingLink';
import WhatsAppButton from '../../../components/admin/WhatsAppButton.vue';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import { EDITABLE_STATUSES, ITEM_STATUSES, type Order, type OrderItemStatus, type OrderStatus } from '../../../domain/models/Order';
import { COURIERS, type Courier, type Product } from '../../../domain/models/Catalog';
import { useAuthStore } from '../../../application/stores/auth';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';
import { onOrderActivity } from '../../../composables/useOrderAlerts';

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
const bill = reactive({ discount: 0, shippingCost: 0, staffNote: '', recipientName: '', contactPhone: '', shippingAddress: '', courier: 'anousith' as Courier, destinationBranch: '' });
const error = ref('');
const saveError = ref('');
const busy = ref(false);
const shipOpen = ref(false);
const trackingNo = ref('');
const courierLink = useTrackingLink();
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
    recipientName: o.recipientName, contactPhone: o.contactPhone, shippingAddress: o.shippingAddress, courier: o.courier ?? 'anousith', destinationBranch: o.destinationBranch ?? '',
  });
  saveError.value = '';
  snapshot.value = editState();
  changedElsewhere.value = false;
};

const load = async () => {
  try {
    order.value = await orderRepository.getOrder(orderId);
    reset();
  } catch (err) {
    error.value = getErrorMessage(err);
  }
};

// Live: another person (pack team, a colleague, the customer's slip) changed a bill. This page reloads
// at once unless something was typed here; then it says so and waits for "load the latest".
const editState = () => JSON.stringify([lines.value, bill]);
const snapshot = ref('');
const changedElsewhere = ref(false);
onOrderActivity(async () => {
  if (!order.value || busy.value) return;
  if (editState() === snapshot.value) return void load();
  try {
    const fresh = await orderRepository.getOrder(orderId);
    // Any other bill changing also rings here; only this bill's own change counts.
    if (JSON.stringify(fresh) !== JSON.stringify(order.value)) changedElsewhere.value = true;
  } catch {
    // Offline for a moment: the next change tries again.
  }
});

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
      destinationBranch: bill.courier === 'pickup' ? '' : bill.destinationBranch,
    });
    reset();
    void dialog.success(t('common.saved'));
  } catch (err) {
    saveError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const changeStatus = async (status: OrderStatus, tracking?: string, refundInput?: { refundAmount: number; refundNote?: string }) => {
  busy.value = true;
  try {
    order.value = await orderRepository.changeStatus(orderId, status, tracking, refundInput);
    reset();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
};

// ── Goods back after delivery ──
const returnOpen = ref(false);
const returnError = ref('');
const returnForm = reactive({ refund: 0, note: '', touched: false });
const returnLines = ref<{ itemId: number; sku: string; name: string; status: string; sold: number; left: number; unitPrice: number; qty: number; restock: boolean }[]>([]);
const itemName = (itemId: number) => order.value?.items.find((i) => i.itemId === itemId)?.name ?? '';
// The sale taken back, with the bill discount shared out the same way the server does; freebies and claims are worth nothing.
const returnValue = computed(() => {
  const o = order.value;
  if (!o || !o.subtotal) return 0;
  const share = Math.max(0, o.subtotal - (o.discount ?? 0)) / o.subtotal;
  const raw = returnLines.value.reduce((t, l) => t + (['freebie', 'claim'].includes(l.status) ? 0 : l.unitPrice * (Number(l.qty) || 0)), 0);
  return Math.round(raw * share * 100) / 100;
});
// What can still go back: what was paid, less refunds already made on this bill.
const refundRoom = computed(() => {
  const o = order.value;
  if (!o) return 0;
  const given = (o.returns ?? []).reduce((t, r) => t + r.refundAmount, 0) + (o.refundAmount ?? 0);
  return Math.max(0, Math.round(((o.totalAmount ?? 0) - given) * 100) / 100);
});
watch(returnValue, (v) => { if (!returnForm.touched) returnForm.refund = Math.min(v, refundRoom.value); });
watch(() => returnForm.refund, (v, old) => { if (returnOpen.value && old !== undefined && v !== Math.min(returnValue.value, refundRoom.value)) returnForm.touched = true; });
const openReturn = () => {
  const o = order.value;
  if (!o) return;
  returnLines.value = o.items.map((i) => ({
    itemId: i.itemId, sku: i.sku, name: i.name, status: i.status, sold: i.qty,
    left: i.qty - (i.returnedQty ?? 0), unitPrice: i.unitPrice ?? 0, qty: 0, restock: true,
  }));
  Object.assign(returnForm, { refund: 0, note: '', touched: false });
  returnError.value = '';
  returnOpen.value = true;
};
const saveReturn = async () => {
  busy.value = true;
  returnError.value = '';
  try {
    order.value = await orderRepository.createReturn(orderId, {
      lines: returnLines.value.filter((l) => l.qty > 0).map((l) => ({ itemId: l.itemId, qty: Number(l.qty), restock: l.restock })),
      refundAmount: Number(returnForm.refund) || 0,
      note: returnForm.note || undefined,
    });
    reset();
    returnOpen.value = false;
  } catch (err) {
    returnError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

// Cancelling after the money came in: ask how much goes back (all of it unless changed).
const refundOpen = ref(false);
const refund = reactive({ amount: 0, note: '' });
const confirmRefund = async () => {
  refundOpen.value = false;
  await changeStatus('cancelled', undefined, { refundAmount: Number(refund.amount) || 0, refundNote: refund.note || undefined });
};

const moveTo = async (status: OrderStatus) => {
  if (status === 'cancelled' && order.value?.paidAt) {
    Object.assign(refund, { amount: order.value.totalAmount ?? 0, note: '' });
    refundOpen.value = true;
    return;
  }
  if (status === 'shipped') {
    trackingNo.value = order.value?.trackingNo ?? '';
    shipOpen.value = true;
    return;
  }
  if (status === 'cancelled' || status === 'confirmed') {
    const cod = order.value?.paymentMethod === 'cod';
    const message = status === 'cancelled'
      ? (cod && order.value?.status === 'shipped' ? t('cod.refused_confirm') : t('orderAction.cancel_confirm'))
      : (cod && order.value?.status === 'pending_payment' ? t('cod.confirm_confirm') : t('orderAction.confirm_confirm'));
    const ok = await dialog.confirm({
      message,
      tone: status === 'cancelled' ? 'danger' : 'primary',
    });
    if (!ok) return;
  }
  await changeStatus(status);
};

// The courier paid over the cash it collected: counted in the cash book from now.
const collectCod = async () => {
  const o = order.value;
  if (!o) return;
  const ok = await dialog.confirm({ message: t('cod.collect_confirm', { amount: f.money(o.totalAmount), orderNo: o.orderNo }), tone: 'primary' });
  if (!ok) return;
  busy.value = true;
  error.value = '';
  try {
    order.value = await orderRepository.collectCod(orderId);
    reset();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
};

const ship = async () => {
  shipOpen.value = false;
  await changeStatus('shipped', trackingNo.value);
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
</script>
