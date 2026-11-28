<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('po.search')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('product.status')" @change="reload">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="s in PO_STATUSES" :key="s" :value="s">{{ $t(`po.status_${s}`) }}</option>
          </select>
          <select v-model="supplierId" class="input-field w-auto shrink-0" :aria-label="$t('po.supplier')" @change="reload">
            <option :value="0">{{ $t('po.all_suppliers') }}</option>
            <option v-for="s in suppliers" :key="s.supplierId" :value="s.supplierId">{{ s.name }}</option>
          </select>
          <button v-if="authStore.isAdmin" type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="open(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('po.add') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" icon="receipt" :message="$t('po.none')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('po.no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('po.supplier') }}</th>
              <th class="text-right">{{ $t('po.qty') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('po.total') }}</th>
              <th>{{ $t('po.expected') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(o, i) in rows" :key="o.poId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="font-mono text-xs font-semibold">{{ o.poNo }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(o.createdAt) }}</td>
              <td>{{ o.supplier.name }}</td>
              <td class="text-right tnum">{{ f.number(o.totalQty) }}</td>
              <td v-if="authStore.isAdmin" class="text-right tnum font-semibold">{{ f.money(o.totalCost) }}</td>
              <td class="text-xs tnum" :class="o.expectedAt ? '' : 'text-ink-subtle'">{{ o.expectedAt ? f.date(o.expectedAt) : '—' }}</td>
              <td>
                <span :class="STATUS_TONE[o.status]">{{ $t(`po.status_${o.status}`) }}</span>
                <NuxtLink v-for="b in o.stockImports" :key="b.importId" to="/admin/stock-imports" class="block font-mono text-[11px] text-primary-ink hover:underline">{{ b.importNo }}</NuxtLink>
              </td>
              <td class="text-right whitespace-nowrap">
                <a :href="`/admin/po-print/${o.poId}`" target="_blank" rel="noopener" class="btn-ghost px-2" :aria-label="$t('po.print')" :title="$t('po.print')"><AppIcon name="print" class="h-4 w-4" /></a>
                <button v-if="authStore.isAdmin && poEditable(o.status)" type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="open(o)"><AppIcon name="edit" class="h-4 w-4" /></button>
                <button v-if="authStore.isAdmin && poMaySend(o.status)" type="button" class="btn-secondary px-3 text-sm" :disabled="busy === o.poId" @click="send(o)"><AppIcon name="send" class="h-3.5 w-3.5" />{{ $t('po.send') }}</button>
                <button v-if="poMayReceive(o.status)" type="button" class="btn-primary px-3 text-sm" :disabled="busy === o.poId" @click="receive(o)"><AppIcon name="inbox-in" class="h-3.5 w-3.5" />{{ $t('po.receive') }}</button>
                <button v-if="authStore.isAdmin && poMayCancel(o.status)" type="button" class="btn-ghost px-2 text-danger text-sm" :disabled="busy === o.poId" @click="cancel(o)">{{ $t('po.cancel') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <!-- New / edit (drafts only): supplier, date, lines with the agreed cost -->
    <AppModal :open="editorOpen" :title="editing ? editing.poNo : $t('po.add')" size="xl" @update:open="editorOpen = $event">
      <form id="po-form" class="flex flex-col gap-4" @submit.prevent="save">
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5 sm:col-span-2">
            <span class="text-sm font-semibold">{{ $t('po.supplier') }}</span>
            <select v-model="form.supplierId" class="input-field" required>
              <option :value="0" disabled>{{ $t('po.pick_supplier') }}</option>
              <option v-for="s in suppliers.filter((x) => x.isActive || x.supplierId === form.supplierId)" :key="s.supplierId" :value="s.supplierId">{{ s.name }}</option>
            </select>
            <NuxtLink v-if="!suppliers.length" to="/admin/suppliers" class="text-xs text-primary-ink hover:underline">{{ $t('supplier.add') }} →</NuxtLink>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('po.expected') }}</span>
            <DateInput v-model="form.expectedAt" class="w-full" />
          </label>
        </div>
        <div class="w-full sm:w-96"><ProductPicker :placeholder="$t('bill.add_product')" @pick="addLine" /></div>
        <div class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th>{{ $t('product.sku') }}</th>
                <th>{{ $t('product.name') }}</th>
                <th class="w-28 text-right">{{ $t('po.qty') }}</th>
                <th class="w-36 text-right">{{ $t('po.cost') }}</th>
                <th class="text-right">{{ $t('po.line_total') }}</th>
                <th class="w-12" />
              </tr>
            </thead>
            <tbody>
              <tr v-if="!lines.length"><td colspan="6" class="text-center text-sm text-ink-subtle">{{ $t('po.no_lines') }}</td></tr>
              <tr v-for="(l, i) in lines" :key="l.productId">
                <td class="font-mono text-xs">{{ l.sku }}</td>
                <td>{{ l.name }}</td>
                <td class="text-right"><input v-model.number="l.qty" type="number" min="1" class="input-field !w-20 text-right tnum ml-auto" required></td>
                <td class="text-right"><input v-model.number="l.costPerUnit" type="number" min="0" step="0.01" class="input-field !w-28 text-right tnum ml-auto" required></td>
                <td class="text-right tnum font-semibold">{{ f.money((l.qty || 0) * (l.costPerUnit || 0)) }}</td>
                <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-end justify-between gap-3">
          <label class="flex flex-col gap-1.5 flex-1 min-w-60">
            <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
            <input v-model.trim="form.note" class="input-field" maxlength="1000">
          </label>
          <p class="text-lg font-bold tnum">{{ $t('po.total') }}: {{ f.money(lines.reduce((t, l) => t + (l.qty || 0) * (l.costPerUnit || 0), 0)) }}</p>
        </div>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="po-form" class="btn-primary" :disabled="saving || !lines.length"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { purchasingRepository } from '../../infrastructure/api/PurchasingRepository';
import { PO_STATUSES, poEditable, poMayCancel, poMayReceive, poMaySend, type PurchaseOrder, type PurchaseOrderStatus, type Supplier } from '../../domain/models/Purchasing';
import type { Product } from '../../domain/models/Catalog';
import { whatsappNumber } from '../../domain/models/Order';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const STATUS_TONE: Record<PurchaseOrderStatus, string> = { draft: 'badge-neutral', sent: 'badge-info', received: 'badge-success', cancelled: 'badge-neutral' };

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const authStore = useAuthStore();
const dialog = useDialog();
const f = useFormat();
const rows = ref<PurchaseOrder[]>([]);
const suppliers = ref<Supplier[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref('');
const supplierId = ref(route.query.supplier ? Number(route.query.supplier) : 0);
const loading = ref(false);
const error = ref('');
const busy = ref<number | null>(null);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await purchasingRepository.getPurchaseOrders({ search: search.value, status: status.value || undefined, supplierId: supplierId.value || undefined, page: page.value, limit: limit.value });
    rows.value = res.orders;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };
const { input, search, onInput, clear } = useSearch(reload);

// ── editor ──
interface Line { productId: number; sku: string; name: string; qty: number; costPerUnit: number }
const editorOpen = ref(false);
const editing = ref<PurchaseOrder | null>(null);
const lines = ref<Line[]>([]);
const form = reactive({ supplierId: 0, expectedAt: '', note: '' });
const saving = ref(false);
const formError = ref('');

const open = (o: PurchaseOrder | null) => {
  editing.value = o;
  lines.value = o ? o.items.map((i) => ({ productId: i.productId, sku: i.sku, name: i.name, qty: i.qty, costPerUnit: i.costPerUnit ?? 0 })) : [];
  Object.assign(form, { supplierId: o?.supplier.supplierId ?? 0, expectedAt: o?.expectedAt ? o.expectedAt.slice(0, 10) : '', note: o?.note ?? '' });
  formError.value = '';
  editorOpen.value = true;
};
// The same product twice adds to its line; the cost starts at today's cost.
const addLine = (p: Product) => {
  const line = lines.value.find((l) => l.productId === p.productId);
  if (line) line.qty += 1;
  else lines.value.push({ productId: p.productId, sku: p.sku, name: p.name, qty: 1, costPerUnit: p.costPrice ?? 0 });
};
const save = async () => {
  if (!form.supplierId) { formError.value = t('po.pick_supplier'); return; }
  saving.value = true;
  formError.value = '';
  try {
    const input = {
      supplierId: form.supplierId, note: form.note || undefined,
      expectedAt: form.expectedAt ? new Date(`${form.expectedAt}T00:00:00+07:00`).toISOString() : null,
      items: lines.value.map((l) => ({ productId: l.productId, qty: Number(l.qty), costPerUnit: Number(l.costPerUnit) || 0 })),
    };
    if (editing.value) await purchasingRepository.updatePurchaseOrder(editing.value.poId, input);
    else await purchasingRepository.createPurchaseOrder(input);
    editorOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

// ── actions ──
const act = async (o: PurchaseOrder, run: () => Promise<unknown>) => {
  busy.value = o.poId;
  try {
    await run();
    await load();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = null;
  }
};
// Sent: marked, and the supplier's WhatsApp opens with the order written out.
const send = (o: PurchaseOrder) => act(o, async () => {
  await purchasingRepository.setPurchaseOrderStatus(o.poId, 'sent');
  if (o.supplier.phone) {
    const text = [t('po.whatsapp_title', { no: o.poNo }), ...o.items.map((i) => `• ${i.sku} ${i.name} × ${i.qty}`), o.note ?? ''].filter(Boolean).join('\n');
    window.open(`https://wa.me/${whatsappNumber(o.supplier.phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }
});
const receive = async (o: PurchaseOrder) => {
  const ok = await dialog.confirm({ message: t('po.receive_confirm', { no: o.poNo }), tone: 'primary' });
  if (!ok) return;
  await act(o, async () => {
    const res = await purchasingRepository.receivePurchaseOrder(o.poId);
    void dialog.success(t('po.received_into', { no: res.importNo }));
  });
};
const cancel = async (o: PurchaseOrder) => {
  const ok = await dialog.confirm({ message: t('po.cancel_confirm', { no: o.poNo }), tone: 'danger' });
  if (ok) await act(o, () => purchasingRepository.setPurchaseOrderStatus(o.poId, 'cancelled'));
};

onMounted(async () => {
  void load();
  suppliers.value = await purchasingRepository.getSuppliers({ all: true }).catch(() => []);
  if (route.query.supplier) void router.replace({ query: {} });
});
onLiveWork(['purchase_order', 'stock_import'], () => void load());
</script>
