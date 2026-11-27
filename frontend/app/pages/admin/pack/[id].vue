<template>
  <div class="max-w-3xl flex flex-col gap-5 page-enter">
    <NuxtLink to="/admin/pack" class="btn-ghost self-start px-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('nav.pack') }}</NuxtLink>

    <LoadingSpinner v-if="!order && !error" />
    <ErrorState v-else-if="!order" class="panel" :message="error" />
    <template v-else>
      <PageHeader :title="order.orderNo" :subtitle="order.confirmedAt ? $t('pack.confirmed_at', { time: f.dateTime(order.confirmedAt) }) : ''">
        <StatusBadge :status="order.status" class="h-9 px-3.5 text-sm rounded" />
        <button type="button" class="btn-secondary print:hidden" @click="print"><AppIcon name="print" class="h-4 w-4" />{{ $t('pack.print') }}</button>
      </PageHeader>

      <section class="panel p-5 grid gap-2 sm:grid-cols-2 text-sm print-document">
        <div>
          <p class="text-xs text-ink-muted">{{ $t('order.ship_to') }}</p>
          <p class="text-base font-bold">{{ order.recipientName }}</p>
          <p class="tnum">{{ order.contactPhone }}</p>
          <p>{{ order.shippingAddress }}</p>
        </div>
        <div>
          <p class="text-xs text-ink-muted">{{ $t('order.courier') }}</p>
          <p class="text-base font-bold">{{ order.courier ? $t(`courier.${order.courier}`) : '—' }}</p>
          <p v-if="order.destinationBranch"><span class="text-ink-muted">{{ $t('checkout.destination_branch') }}:</span> <strong>{{ order.destinationBranch }}</strong></p>
          <p v-if="originBranch" class="print:hidden"><span class="text-ink-muted">{{ $t('shipping.origin_branch') }}:</span> {{ originBranch }}</p>
          <p v-if="order.trackingNo" class="font-mono">{{ order.trackingNo }}</p>
          <p v-if="order.codAmount" class="mt-1 inline-block rounded border-2 border-ink px-2 py-0.5 text-base font-bold tnum">{{ $t('cod.pack_label', { amount: f.money(order.codAmount) }) }}</p>
        </div>
      </section>

      <!-- What to pick: SKU and quantity, no prices -->
      <section class="panel overflow-hidden">
        <table class="data-table w-full">
          <thead>
            <tr>
              <th class="w-10" />
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in order.items" :key="item.itemId" :class="picked.has(item.itemId) ? 'opacity-50' : ''">
              <td><input type="checkbox" :checked="picked.has(item.itemId)" :aria-label="$t('pack.picked')" @change="toggle(item.itemId)" ></td>
              <td class="font-mono font-semibold">{{ item.sku }}</td>
              <td>
                {{ item.name }}
                <span v-if="item.status !== 'normal'" class="ml-1.5 badge-info">{{ $t(`itemStatus.${item.status}`) }}</span>
                <span v-if="item.note" class="block text-xs text-ink-muted">{{ item.note }}</span>
              </td>
              <td class="text-right text-lg font-bold tnum">{{ item.qty }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t border-line">
              <td colspan="3" class="text-right font-semibold">{{ $t('pack.total_pieces') }}</td>
              <td class="text-right text-lg font-bold tnum">{{ order.totalQty }}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section v-if="order.nextStatuses?.length" class="panel p-5 flex flex-col gap-3 print:hidden">
        <label v-if="order.nextStatuses.includes('shipped')" class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.tracking_no') }}</span>
          <input v-model.trim="trackingNo" class="input-field font-mono" maxlength="60" >
        </label>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in order.nextStatuses.filter((x) => x !== 'cancelled')"
            :key="s"
            type="button"
            :class="s === 'pack_failed' ? 'btn-danger' : 'btn-primary'"
            :disabled="busy || (s === 'shipped' && !trackingNo)"
            @click="move(s)"
          >{{ $t(`orderAction.${s}`) }}</button>
        </div>
        <FormError :message="actionError" />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { orderRepository } from '../../../infrastructure/api/OrderRepository';
import { catalogRepository } from '../../../infrastructure/api/CatalogRepository';
import type { ShippingRate } from '../../../domain/models/Catalog';
import type { Order, OrderStatus } from '../../../domain/models/Order';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';
import { onOrderActivity } from '../../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();
const orderId = Number(route.params.id);

const order = ref<Order | null>(null);
const error = ref('');
const actionError = ref('');
const busy = ref(false);
const trackingNo = ref('');
// The shop's drop-off branch for this bill's courier (set on the shipping page).
const rates = ref<ShippingRate[]>([]);
const originBranch = computed(() => rates.value.find((r) => r.courier === order.value?.courier)?.originBranch ?? null);
// Ticks while picking; only on this screen.
const picked = ref(new Set<number>());

const toggle = (itemId: number) => {
  const next = new Set(picked.value);
  if (next.has(itemId)) next.delete(itemId);
  else next.add(itemId);
  picked.value = next;
};

const move = async (status: OrderStatus) => {
  if (status === 'pack_failed') {
    const ok = await dialog.confirm({ message: t('pack.fail_confirm'), tone: 'danger' });
    if (!ok) return;
  }
  busy.value = true;
  actionError.value = '';
  try {
    order.value = await orderRepository.changeStatus(orderId, status, status === 'shipped' ? trackingNo.value : undefined);
  } catch (err) {
    actionError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const print = () => window.print();

onMounted(async () => {
  try {
    order.value = await orderRepository.getOrder(orderId);
    trackingNo.value = order.value.trackingNo ?? '';
    rates.value = await catalogRepository.getShippingRates().catch(() => []);
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});

// Live: the admin edited or cancelled this bill while it is being packed. A tracking number
// being typed here is kept; ticks on picked lines stay (they are only on this screen).
onOrderActivity(async () => {
  if (busy.value) return;
  try {
    const fresh = await orderRepository.getOrder(orderId);
    order.value = fresh;
    if (!trackingNo.value) trackingNo.value = fresh.trackingNo ?? '';
  } catch {
    // Offline for a moment, or no longer this team's bill: keep what is on screen.
  }
});
</script>
