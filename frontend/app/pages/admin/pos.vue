<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Offline & Pending Sync Banners -->
    <div
      v-if="!isOnline"
      class="panel px-4 py-3 border-warning bg-warning/10 flex flex-wrap items-center justify-between gap-2 text-sm"
      role="status"
    >
      <div class="flex items-center gap-2 font-semibold text-warning">
        <span class="w-2.5 h-2.5 rounded-full bg-warning animate-pulse" aria-hidden="true" />
        <span>{{ $t('pos.offline_banner') }}</span>
      </div>
      <span class="text-xs text-ink-muted">{{ $t('pos.offline_hint') }}</span>
    </div>

    <div
      v-if="pendingOrders.length"
      class="panel px-4 py-3 border-primary bg-primary/5 flex flex-wrap items-center justify-between gap-3 text-sm"
      role="status"
    >
      <div class="flex flex-col gap-0.5">
        <span class="font-semibold text-primary-ink">
          {{ $t('pos.pending_sync_count', { count: pendingOrders.length }) }}
        </span>
        <span class="text-xs text-ink-muted">
          {{ isOnline ? $t('pos.pending_sync_ready') : $t('pos.pending_sync_waiting') }}
        </span>
      </div>
      <button
        type="button"
        class="btn-primary h-9 px-3 text-xs"
        :disabled="!isOnline || syncing"
        @click="syncPendingOrders"
      >
        {{ syncing ? $t('pos.syncing') : $t('pos.sync_now') }}
      </button>
    </div>

    <div
      v-if="syncNotice"
      :class="[
        'panel px-4 py-3 text-sm font-semibold flex items-center justify-between gap-2',
        syncNotice.ok ? 'border-success bg-success/10 text-success' : 'border-danger bg-danger/10 text-danger',
      ]"
      role="status"
    >
      <span>{{ syncNotice.text }}</span>
      <button type="button" class="btn-ghost px-2 py-0.5 text-xs" :aria-label="$t('common.close')" @click="syncNotice = null"><AppIcon name="close" class="h-3.5 w-3.5" /></button>
    </div>

    <!-- The last sale: print its receipt or open it; the till is already empty for the next customer -->
    <div v-if="lastSale" class="panel px-4 py-3 border-success bg-success/10 flex flex-wrap items-center justify-between gap-3" role="status">
      <div class="flex flex-col">
        <span class="font-semibold text-success">{{ $t('pos.sale_done', { no: lastSale.orderNo }) }}</span>
        <span class="text-xs text-ink-muted tnum">
          {{ f.money(lastSale.total) }}<template v-if="lastSale.change !== null"> · {{ $t('pos.change') }} {{ f.money(lastSale.change) }}</template>
        </span>
      </div>
      <div class="flex flex-wrap gap-2">
        <a :href="`/admin/receipt/${lastSale.orderId}?print=1`" target="_blank" rel="noopener" class="btn-primary h-9"><AppIcon name="print" class="h-4 w-4" />{{ $t('receipt.action') }}</a>
        <NuxtLink :to="`/admin/orders/${lastSale.orderId}`" class="btn-secondary h-9">{{ $t('pos.open_bill') }}</NuxtLink>
        <button type="button" class="btn-ghost h-9 px-2" :aria-label="$t('common.close')" @click="lastSale = null"><AppIcon name="close" class="h-4 w-4" /></button>
      </div>
    </div>

    <form class="grid gap-5 xl:grid-cols-[1fr_24rem] items-start" @submit.prevent="submit">
      <section class="panel overflow-hidden">
        <!-- Customer and product side by side on wide screens (one long box each was too wide) -->
        <div class="px-5 py-4 border-b border-line grid gap-3 lg:grid-cols-2 items-start">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('pos.customer') }}</span>
            <CustomerPicker v-model="customer" />
            <span class="text-xs text-ink-subtle">{{ $t('pos.customer_hint') }}</span>
            <span v-if="memberDiscount" class="badge-warning self-start">{{ $t('customer.discount_badge', { percent: memberDiscount }) }}</span>
          </label>
          <!-- Not a filter: picking a product adds it to the bill -->
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('pos.products') }}</span>
            <ProductPicker :placeholder="$t('bill.add_product')" @pick="add" />
            <!-- Barcode scanner (or typing a code): Enter adds one piece, the box stays ready for the next -->
            <span class="flex items-center gap-2">
              <input
                ref="scanBox"
                v-model.trim="scanCode"
                class="input-field font-mono placeholder:font-sans"
                :placeholder="$t('pos.scan_placeholder')"
                :aria-label="$t('pos.scan_placeholder')"
                autocomplete="off"
                :disabled="scanning"
                @keydown.enter.prevent="scan"
              >
            </span>
            <span v-if="scanMessage" :class="['text-xs font-semibold', scanMessage.ok ? 'text-success' : 'text-danger']" role="status">{{ scanMessage.text }}</span>
          </div>
        </div>

        <EmptyState v-if="!lines.length" :message="$t('pos.empty')" icon="cart" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th>{{ $t('product.sku') }}</th>
                <th>{{ $t('product.name') }}</th>
                <th class="text-right">{{ $t('product.stock') }}</th>
                <th class="w-28 text-right">{{ $t('order.qty') }}</th>
                <th class="text-right">{{ $t('bill.unit_price') }}</th>
                <th class="text-right">{{ $t('bill.line_total') }}</th>
                <th class="w-12" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(line, i) in lines" :key="line.product.productId">
                <td class="font-mono text-xs">{{ line.product.sku }}</td>
                <td>{{ line.product.name }}</td>
                <td :class="['text-right tnum', (line.product.stockQty ?? 0) < line.qty ? 'text-danger font-semibold' : 'text-ink-muted']">{{ line.product.stockQty }}</td>
                <td class="text-right"><input v-model.number="line.qty" type="number" min="1" class="input-field !w-20 text-right tnum ml-auto" ></td>
                <td class="text-right tnum">{{ f.money(unit(line)) }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(unit(line) * (line.qty || 0)) }}</td>
                <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <!-- Quick tiles: tap to add one piece (the shop's products in stock; the search box above finds the rest) -->
        <div v-if="tiles.length" class="px-5 py-3 border-t border-line">
          <button type="button" class="flex w-full items-center justify-between text-sm font-semibold" :aria-expanded="showTiles" @click="toggleTiles">
            {{ $t('pos.quick_tiles') }}
            <AppIcon name="back" :class="['h-4 w-4 text-ink-muted transition-transform', showTiles ? 'rotate-90' : '-rotate-90']" />
          </button>
          <ul v-if="showTiles" class="mt-3 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            <li v-for="p in tiles" :key="p.productId">
              <button type="button" class="w-full h-full rounded-lg border border-line bg-surface hover:border-primary active:scale-[0.98] transition flex flex-col overflow-hidden text-left" @click="add(p)">
                <img v-if="p.imageUrl" :src="thumb(p.imageUrl) ?? undefined" alt="" class="aspect-square w-full object-cover bg-surface-2" loading="lazy">
                <span v-else class="aspect-square w-full grid place-items-center bg-surface-2 text-ink-subtle"><AppIcon name="box" class="h-6 w-6" /></span>
                <span class="px-1.5 pt-1 text-xs font-medium leading-tight line-clamp-2">{{ p.name }}<template v-if="p.color || p.size"> · {{ [p.color, p.size].filter(Boolean).join('/') }}</template></span>
                <span class="px-1.5 pb-1.5 text-xs tnum font-semibold text-primary-ink">{{ f.money(p.promoPrice ?? p.standardPrice) }}</span>
              </button>
            </li>
          </ul>
        </div>

      </section>

      <aside class="panel p-5 flex flex-col gap-3 xl:sticky xl:top-24">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.courier') }}</span>
          <select v-model="form.courier" class="input-field">
            <option v-for="r in rates" :key="r.courier" :value="r.courier">{{ $t(`courier.${r.courier}`) }} · {{ f.money(shippingFee(r, pieces)) }}</option>
          </select>
        </label>
        <template v-if="form.courier !== 'pickup'">
          <input v-model.trim="form.recipientName" class="input-field" :placeholder="$t('checkout.recipient')" :aria-label="$t('checkout.recipient')" maxlength="150" >
          <PhoneInput v-model="form.contactPhone" :placeholder="$t('checkout.phone')" />
          <input v-model.trim="form.destinationBranch" class="input-field" :placeholder="$t('checkout.destination_branch')" :aria-label="$t('checkout.destination_branch')" maxlength="150" >
          <AddressFields :model-value="posAddress" :required="false" />
        </template>
        <label class="flex items-center justify-between gap-2">
          <span class="text-sm font-semibold">{{ $t('order.discount') }}</span>
          <input v-model.number="form.discount" type="number" min="0" step="0.01" class="input-field !w-28 !h-8 !text-xs text-right tnum" >
        </label>
        <textarea v-model.trim="form.staffNote" rows="2" class="input-field" :placeholder="$t('bill.staff_note')" :aria-label="$t('bill.staff_note')" maxlength="1000" />
        <label class="flex items-center gap-2 text-sm">
          <input v-model="form.paid" type="checkbox" @change="form.paid && (form.cod = false)" >
          <span>{{ $t('pos.paid_now') }}</span>
        </label>
        <label v-if="chosenRate?.codEnabled" class="flex items-center gap-2 text-sm">
          <input v-model="form.cod" type="checkbox" @change="form.cod && (form.paid = false)" >
          <span>{{ $t('cod.cod') }}<template v-if="chosenRate.codFee"> (+{{ f.money(chosenRate.codFee) }})</template></span>
        </label>

        <!-- Counter sale paid in cash: what the customer handed over, and the change -->
        <div v-if="form.paid" class="flex flex-col gap-2 rounded-lg bg-surface-2 p-3">
          <label class="flex items-center justify-between gap-2">
            <span class="text-sm font-semibold">{{ $t('pos.received') }}</span>
            <input v-model.number="received" type="number" min="0" step="1000" inputmode="numeric" class="input-field !w-36 text-right tnum" :placeholder="f.number(grandTotal)">
          </label>
          <div class="flex flex-wrap gap-1.5">
            <button v-for="amt in cashShortcuts" :key="amt" type="button" class="btn-secondary h-8 px-2.5 text-xs tnum" @click="received = amt">{{ f.number(amt) }}</button>
          </div>
          <p v-if="received" :class="['flex justify-between text-sm font-bold tnum', change < 0 ? 'text-danger' : 'text-success']">
            <span>{{ change < 0 ? $t('pos.short') : $t('pos.change') }}</span><span>{{ f.money(Math.abs(change)) }}</span>
          </p>
        </div>
        <label class="flex items-center gap-2 text-sm">
          <input v-model="autoPrint" type="checkbox">
          <span>{{ $t('pos.auto_print') }}</span>
        </label>

        <dl class="text-sm space-y-1 tnum border-t border-line pt-3">
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(subtotal) }}</dd></div>
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt><dd>{{ f.money(shipping) }}</dd></div>
          <div class="flex justify-between text-lg font-bold"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(grandTotal) }}</dd></div>
        </dl>
        <FormError :message="error" />
        <button type="submit" class="btn-primary" :disabled="busy || !lines.length">
          {{ busy ? $t('common.saving') : isOnline ? $t('pos.create') : $t('pos.save_offline') }}
        </button>
      </aside>
    </form>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import CustomerPicker from '../../components/admin/CustomerPicker.vue';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import AddressFields from '../../components/shop/AddressFields.vue';
import { emptyAddress, formatAddress } from '../../domain/models/Address';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import { customerRepository } from '../../infrastructure/api/CustomerRepository';
import { shippingFee, unitPriceFor, type Courier, type PriceTier, type Product, type ShippingRate, shippingFor } from '../../domain/models/Catalog';
import type { Customer } from '../../domain/models/User';
import { useFormat } from '../../composables/useFormat';
import { useThumbUrl } from '../../composables/useMediaUrl';
import { getErrorMessage } from '../../utils/errors';
import {
  cachePosProducts,
  cachePosRates,
  clearPosDraft,
  enqueueOfflinePosOrder,
  listOfflinePosOrders,
  loadCachedPosRates,
  loadPosDraft,
  lookupCachedPosProduct,
  removeOfflinePosOrder,
  savePosDraft,
  type OfflinePosOrder,
  type OfflinePosOrderPayload,
} from '../../composables/usePosOffline';

definePageMeta({ layout: 'admin' });

const f = useFormat();
const rates = ref<ShippingRate[]>([]);
const customer = ref<Customer | null>(null);
const tiers = ref(new Map<number, PriceTier[]>());
// The picked customer's percent off everything (regular customer), same as the server applies.
const memberDiscount = ref<number | null>(null);
const lines = ref<{ product: Product; qty: number }[]>([]);
const form = reactive({ courier: 'pickup' as Courier, recipientName: '', contactPhone: '', shippingAddress: '', destinationBranch: '', discount: 0, staffNote: '', paid: false, cod: false });
const posAddress = reactive(emptyAddress());
watch(posAddress, (a) => {
  form.shippingAddress = formatAddress(a);
}, { deep: true });
const chosenRate = computed(() => (form.courier === 'pickup' ? undefined : rates.value.find((r) => r.courier === form.courier)));
watch(chosenRate, (r) => { if (!r?.codEnabled) form.cod = false; });
const busy = ref(false);
const error = ref('');

// Offline-first state (IndexedDB draft + queued offline bills)
const isOnline = ref(true);
const pendingOrders = ref<OfflinePosOrder[]>([]);
const syncing = ref(false);
const syncNotice = ref<{ ok: boolean; text: string } | null>(null);
let draftTimer: ReturnType<typeof setTimeout> | null = null;

const pieces = computed(() => lines.value.reduce((t, l) => t + (l.qty || 0), 0));
// Preview only: the server prices each line with this customer's steps.
const unit = (line: { product: Product; qty: number }) => unitPriceFor(line.product.standardPrice, tiers.value.get(line.product.productId), line.qty || 1, line.product.promoPrice, memberDiscount.value);
const subtotal = computed(() => lines.value.reduce((t, l) => t + unit(l) * (l.qty || 0), 0));
const shipping = computed(() => {
  const rate = rates.value.find((r) => r.courier === form.courier);
  return rate ? shippingFor(rate, pieces.value, form.cod) : 0;
});
const grandTotal = computed(() => Math.max(0, subtotal.value - (form.discount || 0)) + shipping.value);

// Cash at the counter: the change to give back, and quick amounts (exact, then round notes up).
const received = ref<number | null>(null);
const change = computed(() => (received.value || 0) - grandTotal.value);
const cashShortcuts = computed(() => {
  const total = Math.ceil(grandTotal.value);
  if (!total) return [];
  const ups = [10000, 50000, 100000].map((n) => Math.ceil(total / n) * n);
  return [...new Set([total, ...ups])].slice(0, 4);
});

// After a sale the till stays here for the next customer; the receipt can print by itself.
const lastSale = ref<{ orderId: number; orderNo: string; total: number; change: number | null } | null>(null);
const AUTO_PRINT_KEY = 'talatlao.pos.autoPrint';
const autoPrint = ref(false);
watch(autoPrint, (on) => { try { localStorage.setItem(AUTO_PRINT_KEY, on ? '1' : '0'); } catch { /* private mode */ } });

// Quick tiles: products in stock from the list loaded for offline scanning.
const thumb = useThumbUrl();
const allProducts = ref<Product[]>([]);
const tiles = computed(() => allProducts.value.filter((p) => (p.stockQty ?? 0) > 0).slice(0, 24));
const TILES_KEY = 'talatlao.pos.tiles';
const showTiles = ref(true);
const toggleTiles = () => {
  showTiles.value = !showTiles.value;
  try { localStorage.setItem(TILES_KEY, showTiles.value ? '1' : '0'); } catch { /* private mode */ }
};

const { t } = useI18n();
// Scanner input: barcode or SKU, one piece per scan.
const scanBox = ref<HTMLInputElement | null>(null);
const scanCode = ref('');
const scanning = ref(false);
const scanMessage = ref<{ ok: boolean; text: string } | null>(null);
const scan = async () => {
  const code = scanCode.value;
  if (!code) return;
  scanning.value = true;
  try {
    let product: Product | null = null;
    if (isOnline.value) {
      try {
        product = await catalogRepository.lookupProduct(code);
        void cachePosProducts([product]);
      } catch (err) {
        product = await lookupCachedPosProduct(code);
        if (!product) throw err;
      }
    } else {
      product = await lookupCachedPosProduct(code);
      if (!product) throw new Error(t('pos.not_found_offline'));
    }
    add(product);
    scanMessage.value = { ok: true, text: t('pos.scan_added', { name: product.name }) };
  } catch (err) {
    scanMessage.value = { ok: false, text: `${code}: ${getErrorMessage(err)}` };
  } finally {
    scanCode.value = '';
    scanning.value = false;
    await nextTick();
    scanBox.value?.focus();
  }
};

const add = (product: Product) => {
  const line = lines.value.find((l) => l.product.productId === product.productId);
  if (line) line.qty += 1;
  else lines.value.push({ product, qty: 1 });
};

const resetBill = async () => {
  lines.value = [];
  customer.value = null;
  form.courier = 'pickup';
  form.recipientName = '';
  form.contactPhone = '';
  form.shippingAddress = '';
  Object.assign(posAddress, emptyAddress());
  form.destinationBranch = '';
  form.discount = 0;
  form.staffNote = '';
  form.paid = false;
  form.cod = false;
  received.value = null;
  await clearPosDraft();
};

const scheduleDraftSave = () => {
  if (draftTimer) clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (!lines.value.length) {
      void clearPosDraft();
      return;
    }
    void savePosDraft({
      lines: lines.value,
      form: { ...form },
      updatedAt: Date.now(),
    });
  }, 350);
};

watch([lines, form], scheduleDraftSave, { deep: true });

watch(customer, async (c) => {
  tiers.value = new Map();
  memberDiscount.value = null;
  form.recipientName = c?.fullName || '';
  form.contactPhone = c?.phone || '';
  Object.assign(posAddress, {
    detail: '',
    province: (c as { province?: string | null } | null)?.province || '',
    district: (c as { district?: string | null } | null)?.district || '',
    village: (c as { village?: string | null } | null)?.village || '',
  });
  if (!c || !isOnline.value) return;
  try {
    const pricing = await customerRepository.getCustomerPricing(c.userId);
    tiers.value = new Map(pricing.products.filter((p) => p.tiers.length).map((p) => [p.productId, p.tiers]));
    memberDiscount.value = pricing.discountPercent;
  } catch {
    // Offline fallback: use standard price when customer pricing API is unreachable.
  }
});

const syncPendingOrders = async () => {
  if (!isOnline.value || syncing.value) return;
  const queue = await listOfflinePosOrders();
  pendingOrders.value = queue;
  if (!queue.length) return;

  syncing.value = true;
  let syncedCount = 0;
  try {
    for (const item of queue) {
      await orderRepository.createPosOrder(item.payload);
      await removeOfflinePosOrder(item.id);
      syncedCount += 1;
    }
    pendingOrders.value = await listOfflinePosOrders();
    if (syncedCount > 0) {
      syncNotice.value = { ok: true, text: t('pos.sync_success', { count: syncedCount }) };
    }
  } catch (err) {
    pendingOrders.value = await listOfflinePosOrders();
    syncNotice.value = { ok: false, text: `${t('pos.sync_failed')}: ${getErrorMessage(err)}` };
  } finally {
    syncing.value = false;
  }
};

const handleOnline = () => {
  isOnline.value = true;
  void syncPendingOrders();
};

const handleOffline = () => {
  isOnline.value = false;
};

onMounted(async () => {
  isOnline.value = typeof navigator !== 'undefined' ? navigator.onLine : true;
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // Restore saved draft and pending queue from IndexedDB
  const [draft, queued, cachedRates] = await Promise.all([
    loadPosDraft(),
    listOfflinePosOrders(),
    loadCachedPosRates(),
  ]);
  pendingOrders.value = queued;
  if (cachedRates.length) rates.value = cachedRates;
  if (draft?.lines?.length) {
    lines.value = draft.lines;
    Object.assign(form, draft.form);
  }

  try {
    autoPrint.value = localStorage.getItem(AUTO_PRINT_KEY) === '1';
    showTiles.value = localStorage.getItem(TILES_KEY) !== '0';
  } catch { /* private mode */ }
  scanBox.value?.focus();

  if (isOnline.value) {
    try {
      const freshRates = await catalogRepository.getShippingRates();
      rates.value = freshRates;
      void cachePosRates(freshRates);
    } catch {
      // Fallback to cached rates already loaded above
    }
    // Pre-cache active shop products in IndexedDB for offline barcode scanning & searching
    void catalogRepository
      .getProducts({ limit: 200 })
      .then((res) => {
        allProducts.value = res.products;
        return cachePosProducts(res.products);
      })
      .catch(() => {});

    if (queued.length) {
      void syncPendingOrders();
    }
  }
});

onBeforeUnmount(() => {
  if (draftTimer) clearTimeout(draftTimer);
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
});

const queueOrderOffline = async (payload: OfflinePosOrderPayload) => {
  const entry: OfflinePosOrder = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    total: grandTotal.value,
    pieces: pieces.value,
    recipientName: form.recipientName || undefined,
    payload,
  };
  await enqueueOfflinePosOrder(entry);
  pendingOrders.value = await listOfflinePosOrders();
  await resetBill();
  syncNotice.value = { ok: true, text: t('pos.saved_offline_notice') };
  await nextTick();
  scanBox.value?.focus();
};

const submit = async () => {
  busy.value = true;
  error.value = '';
  const payload: OfflinePosOrderPayload = {
    customerId: customer.value?.userId,
    items: lines.value.map((l) => ({ productId: l.product.productId, qty: l.qty })),
    courier: form.courier,
    recipientName: form.recipientName || undefined,
    contactPhone: form.contactPhone || undefined,
    shippingAddress: form.shippingAddress || undefined,
    destinationBranch: form.destinationBranch || undefined,
    discount: Number(form.discount) || 0,
    staffNote: form.staffNote || undefined,
    paid: form.paid,
    paymentMethod: form.cod ? 'cod' : 'transfer',
  };

  if (!isOnline.value) {
    try {
      await queueOrderOffline(payload);
    } finally {
      busy.value = false;
    }
    return;
  }

  // Opened now, inside the click, so the browser does not block it as a pop-up; filled once the bill exists.
  const printWindow = autoPrint.value ? window.open('', '_blank') : null;
  try {
    const order = await orderRepository.createPosOrder(payload);
    const total = grandTotal.value;
    const givenChange = form.paid && received.value ? received.value - total : null;
    await resetBill();
    lastSale.value = { orderId: order.orderId, orderNo: order.orderNo, total, change: givenChange };
    if (printWindow) printWindow.location.href = `/admin/receipt/${order.orderId}?print=1`;
    await nextTick();
    scanBox.value?.focus();
  } catch (err: unknown) {
    printWindow?.close();
    // If the network dropped mid-request (no HTTP status code from server), save offline automatically
    const httpErr = err as { response?: unknown; statusCode?: number; status?: number } | null;
    const isNetworkDrop = !navigator.onLine || (!httpErr?.response && !httpErr?.statusCode && !httpErr?.status);
    if (isNetworkDrop) {
      isOnline.value = false;
      await queueOrderOffline(payload);
    } else {
      error.value = getErrorMessage(err);
    }
  } finally {
    busy.value = false;
  }
};
</script>
