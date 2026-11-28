<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and status filter on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('stockImport.search_placeholder')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('product.status')" @change="reload">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="s in ['pending', 'approved', 'rejected']" :key="s" :value="s">{{ $t(`approval.${s}`) }}</option>
          </select>
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('stockImport.add_short') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !imports.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!imports.length" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('stockImport.no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('stockImport.items') }}</th>
              <th>{{ $t('common.note') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('stockImport.total_cost') }}</th>
              <th>{{ $t('stockImport.created_by') }}</th>
              <th>{{ $t('stockImport.approved_by') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in imports" :key="row.importId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + idx + 1 }}</td>
              <td class="font-mono text-xs font-semibold">{{ row.importNo }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(row.createdAt) }}</td>
              <!-- One line; the full list is in the tooltip -->
              <td class="max-w-[240px] truncate" :title="row.items.map((i) => `${i.sku} ×${i.qty}`).join(', ')">
                <span v-for="(i, n) in row.items" :key="i.itemId">{{ n ? ', ' : '' }}{{ i.sku }} ×{{ i.qty }}</span>
              </td>
              <td class="max-w-[200px] truncate" :class="row.note || row.supplier ? '' : 'text-ink-subtle'" :title="row.note || undefined">
                <span v-if="row.supplier" class="font-semibold">{{ row.supplier.name }}</span><span v-if="row.supplier && row.note"> · </span>{{ row.note || (row.supplier ? '' : '—') }}
              </td>
              <td class="text-right tnum">{{ f.number(row.totalQty) }}</td>
              <td v-if="authStore.isAdmin" class="text-right tnum">{{ f.money(row.totalCost) }}</td>
              <td>{{ row.createdBy }}</td>
              <td :class="row.approvedBy ? '' : 'text-ink-subtle'">{{ row.approvedBy || '—' }}</td>
              <td><StatusBadge :status="row.status" group="approval" /></td>
              <td class="text-right whitespace-nowrap space-x-1.5">
                <template v-if="row.status === 'pending'">
                  <button type="button" class="icon-btn" :title="$t('common.edit')" :aria-label="$t('common.edit')" @click="openEditor(row)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  <template v-if="authStore.isAdmin">
                    <button type="button" class="icon-btn-success" :title="$t('approval.approve')" :aria-label="$t('approval.approve')" @click="decide(row, 'approve')"><AppIcon name="check" class="h-4 w-4" /></button>
                    <button type="button" class="icon-btn-danger" :title="$t('approval.reject')" :aria-label="$t('approval.reject')" @click="decide(row, 'reject')"><AppIcon name="close" class="h-4 w-4" /></button>
                  </template>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.importNo : $t('stockImport.add')" size="xl">
      <form id="import-form" class="flex flex-col gap-4" @submit.prevent="save">
        <!-- Shorter than the note box below: a search, not a form field -->
        <ProductPicker class="w-full sm:max-w-md" @pick="addLine" />
        <EmptyState v-if="!lines.length" :message="$t('stockImport.empty')" icon="list" compact />
        <table v-else class="data-table w-full">
          <thead>
            <tr>
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th class="w-28 text-right">{{ $t('order.qty') }}</th>
              <template v-if="anyExpiry">
                <th class="w-40">{{ $t('expiry.date') }}</th>
                <th class="w-32">{{ $t('expiry.lot') }}</th>
              </template>
              <th v-if="authStore.isAdmin" class="w-32 text-right">{{ $t('stockImport.cost_per_unit') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('bill.line_total') }}</th>
              <th class="w-12" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in lines" :key="line.key">
              <td class="font-mono text-xs">{{ line.sku }}</td>
              <td>{{ line.name }}</td>
              <td class="text-right"><input v-model.number="line.qty" type="number" min="1" class="input-field !w-20 text-right tnum ml-auto" required ></td>
              <!-- Only products that track expiry: the date is required, the lot optional -->
              <template v-if="anyExpiry">
                <template v-if="line.tracksExpiry">
                  <td><DateInput v-model="line.expiryDate" input-class="!w-36 !h-8 !text-xs tnum" required :aria-label="$t('expiry.date')" /></td>
                  <td><input v-model.trim="line.lotNo" class="input-field !w-28 font-mono text-xs" maxlength="60" :aria-label="$t('expiry.lot')" ></td>
                </template>
                <td v-else colspan="2" class="text-ink-subtle">—</td>
              </template>
              <td v-if="authStore.isAdmin" class="text-right"><input v-model.number="line.costPerUnit" type="number" min="0" step="0.01" class="input-field !w-28 text-right tnum ml-auto" required ></td>
              <td v-if="authStore.isAdmin" class="text-right tnum">{{ f.money((line.costPerUnit || 0) * (line.qty || 0)) }}</td>
              <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
            </tr>
          </tbody>
        </table>
        <div class="grid gap-3 sm:grid-cols-[18rem_1fr]">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('po.supplier') }}</span>
            <select v-model="supplierId" class="input-field">
              <option :value="null">{{ $t('po.no_supplier') }}</option>
              <option v-for="s in suppliers.filter((x) => x.isActive || x.supplierId === supplierId)" :key="s.supplierId" :value="s.supplierId">{{ s.name }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
            <input v-model.trim="note" class="input-field" maxlength="1000" >
          </label>
        </div>
        <p v-if="anyExpiry" class="text-xs text-ink-subtle">{{ $t('expiry.import_hint') }}</p>
        <label v-if="authStore.isAdmin && !editing" class="flex items-center gap-2 text-sm"><input v-model="approveNow" type="checkbox" >{{ $t('stockImport.approve_now') }}</label>
        <p v-if="!authStore.isAdmin" class="text-xs text-ink-subtle">{{ $t('stockImport.employee_hint') }}</p>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="import-form" class="btn-primary" :disabled="saving || !lines.length"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { stockRepository } from '../../infrastructure/api/StockRepository';
import type { StockImport } from '../../domain/models/Stock';
import type { Product } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';
import { purchasingRepository } from '../../infrastructure/api/PurchasingRepository';
import type { Supplier } from '../../domain/models/Purchasing';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();

const imports = ref<StockImport[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref(String(route.query.status ?? ''));
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await stockRepository.getStockImports({ search: search.value, status: status.value || undefined, page: page.value, limit: limit.value });
    imports.value = res.imports;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const { input, search, onInput, clear } = useSearch(reload);
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

// ── Editor ──
// A product that tracks expiry may come in several lots on one bill, one line each.
interface Line {
  key: number; productId: number; sku: string; name: string; qty: number; costPerUnit: number;
  tracksExpiry: boolean; expiryDate: string; lotNo: string;
}
let nextKey = 1;
const editorOpen = ref(false);
const editing = ref<StockImport | null>(null);
const lines = ref<Line[]>([]);
const anyExpiry = computed(() => lines.value.some((l) => l.tracksExpiry));
const note = ref('');
const supplierId = ref<number | null>(null);
const suppliers = ref<Supplier[]>([]);
const approveNow = ref(false);
const saving = ref(false);
const formError = ref('');

const openEditor = (row: StockImport | null) => {
  editing.value = row;
  lines.value = row
    ? row.items.map((i) => ({
      key: nextKey++, productId: i.productId, sku: i.sku, name: i.name, qty: i.qty, costPerUnit: i.costPerUnit ?? i.currentCost ?? 0,
      tracksExpiry: i.tracksExpiry, expiryDate: i.expiryDate ?? '', lotNo: i.lotNo ?? '',
    }))
    : [];
  note.value = row?.note ?? '';
  supplierId.value = row?.supplier?.supplierId ?? null;
  approveNow.value = false;
  if (!suppliers.value.length) void purchasingRepository.getSuppliers({ all: true }).then((list) => { suppliers.value = list; }).catch(() => undefined);
  formError.value = '';
  editorOpen.value = true;
};

// Picking the same product again adds a piece, except for expiry products: that is another lot.
const addLine = (p: Product) => {
  const line = !p.tracksExpiry && lines.value.find((l) => l.productId === p.productId);
  if (line) line.qty += 1;
  else lines.value.push({
    key: nextKey++, productId: p.productId, sku: p.sku, name: p.name, qty: 1, costPerUnit: p.costPrice ?? 0,
    tracksExpiry: !!p.tracksExpiry, expiryDate: '', lotNo: '',
  });
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const items = lines.value.map((l) => ({
      productId: l.productId,
      qty: l.qty,
      ...(authStore.isAdmin ? { costPerUnit: Number(l.costPerUnit) || 0 } : {}),
      ...(l.tracksExpiry ? { expiryDate: l.expiryDate || null, lotNo: l.lotNo || null } : {}),
    }));
    if (editing.value) await stockRepository.updateStockImport(editing.value.importId, { items, note: note.value || undefined, supplierId: supplierId.value });
    else await stockRepository.createStockImport({ items, note: note.value || undefined, supplierId: supplierId.value, approveNow: approveNow.value || undefined });
    editorOpen.value = false;
    void load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const decide = async (row: StockImport, decision: 'approve' | 'reject') => {
  const ok = await dialog.confirm({
    message: t(decision === 'approve' ? 'stockImport.approve_confirm' : 'stockImport.reject_confirm', { no: row.importNo }),
    tone: decision === 'approve' ? 'primary' : 'danger',
    onConfirm: () => stockRepository.decideStockImport(row.importId, decision),
  });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['stock_import'], () => void load());
</script>
