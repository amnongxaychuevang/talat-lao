<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and filters on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('adjustment.search_placeholder')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="reason" class="input-field w-auto shrink-0" :aria-label="$t('adjustment.reason')" @change="reload">
            <option value="">{{ $t('adjustment.all_reasons') }}</option>
            <option v-for="r in ADJUSTMENT_REASONS" :key="r" :value="r">{{ $t(`adjustmentReason.${r}`) }}</option>
          </select>
          <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('product.status')" @change="reload">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="s in ['pending', 'approved', 'rejected']" :key="s" :value="s">{{ $t(`approval.${s}`) }}</option>
          </select>
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openEditor"><AppIcon name="plus" class="h-4 w-4" />{{ $t('adjustment.add') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('adjustment.no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('adjustment.reason') }}</th>
              <th>{{ $t('stockImport.items') }}</th>
              <th>{{ $t('common.note') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('adjustment.value') }}</th>
              <th>{{ $t('stockImport.created_by') }}</th>
              <th>{{ $t('stockImport.approved_by') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in rows" :key="row.adjustmentId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + idx + 1 }}</td>
              <td class="font-mono text-xs font-semibold">{{ row.adjustmentNo }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(row.createdAt) }}</td>
              <td><span :class="row.reason === 'count_correction' ? 'badge-info' : 'badge-warning'">{{ $t(`adjustmentReason.${row.reason}`) }}</span></td>
              <!-- One line; the full list is in the tooltip -->
              <td class="max-w-[240px] truncate" :title="row.items.map((i) => `${i.sku} ${signed(i.qtyChange)}`).join(', ')">
                <span v-for="(i, n) in row.items" :key="i.itemId">{{ n ? ', ' : '' }}{{ i.sku }} <strong :class="i.qtyChange < 0 ? 'text-danger' : 'text-success'">{{ signed(i.qtyChange) }}</strong></span>
              </td>
              <td class="max-w-[200px] truncate" :class="row.note ? '' : 'text-ink-subtle'" :title="row.note || undefined">{{ row.note || '—' }}</td>
              <!-- Pending rows show an estimate at today's cost, marked ≈ (hover for why) -->
              <td
                v-if="authStore.isAdmin"
                :class="['text-right tnum font-semibold whitespace-nowrap', (row.status === 'approved' ? row.totalValue ?? 0 : preview(row)) < 0 ? 'text-danger' : 'text-success']"
                :title="row.status === 'pending' ? $t('adjustment.estimate') : undefined"
              >
                <span v-if="row.status === 'pending'" class="font-normal text-ink-subtle">≈ </span>{{ f.money(row.status === 'approved' ? row.totalValue : preview(row)) }}
              </td>
              <td>{{ row.createdBy }}</td>
              <td :class="row.approvedBy ? '' : 'text-ink-subtle'">{{ row.approvedBy || '—' }}</td>
              <td><StatusBadge :status="row.status" group="approval" /></td>
              <td class="text-right whitespace-nowrap space-x-1.5">
                <template v-if="authStore.isAdmin && row.status === 'pending'">
                  <button type="button" class="icon-btn-success" :title="$t('approval.approve')" :aria-label="$t('approval.approve')" @click="decide(row, 'approve')"><AppIcon name="check" class="h-4 w-4" /></button>
                  <button type="button" class="icon-btn-danger" :title="$t('approval.reject')" :aria-label="$t('approval.reject')" @click="decide(row, 'reject')"><AppIcon name="close" class="h-4 w-4" /></button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <AppModal v-model:open="editorOpen" :title="$t('adjustment.add')" size="lg">
      <form id="adjustment-form" class="flex flex-col gap-4" @submit.prevent="save">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('adjustment.reason') }}</span>
          <select v-model="form.reason" class="input-field" required>
            <option v-for="r in ADJUSTMENT_REASONS" :key="r" :value="r">{{ $t(`adjustmentReason.${r}`) }}</option>
          </select>
        </label>
        <!-- Shorter than the note box below: a search, not a form field -->
        <ProductPicker class="w-full sm:max-w-md" @pick="addLine" />
        <EmptyState v-if="!lines.length" :message="$t('stockImport.empty')" icon="list" compact />
        <table v-else class="data-table w-full">
          <thead>
            <tr>
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th class="text-right">{{ $t('product.stock') }}</th>
              <th class="w-32 text-right">{{ $t('adjustment.change') }}</th>
              <th class="text-right">{{ $t('adjustment.after') }}</th>
              <th class="w-12" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in lines" :key="line.productId">
              <td class="font-mono text-xs">{{ line.sku }}</td>
              <td>{{ line.name }}</td>
              <td class="text-right tnum text-ink-muted">{{ line.stockQty }}</td>
              <td class="text-right"><input v-model.number="line.qtyChange" type="number" step="1" class="input-field !w-24 text-right tnum ml-auto" required></td>
              <td :class="['text-right tnum font-semibold', line.stockQty + (line.qtyChange || 0) < 0 ? 'text-danger' : '']">{{ line.stockQty + (line.qtyChange || 0) }}</td>
              <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
            </tr>
          </tbody>
        </table>
        <p class="text-xs text-ink-subtle">{{ $t('adjustment.change_hint') }}</p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <input v-model.trim="form.note" class="input-field" maxlength="1000" :placeholder="$t('adjustment.note_hint')">
        </label>
        <p class="text-xs text-ink-subtle">{{ authStore.isAdmin ? $t('adjustment.admin_hint') : $t('adjustment.employee_hint') }}</p>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="adjustment-form" class="btn-primary" :disabled="saving || !lines.length"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { stockRepository } from '../../infrastructure/api/StockRepository';
import { ADJUSTMENT_REASONS, type AdjustmentReason, type StockAdjustment } from '../../domain/models/Stock';
import type { Product } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();

const rows = ref<StockAdjustment[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref(String(route.query.status ?? ''));
const reason = ref('');
const loading = ref(false);
const error = ref('');

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
// Pending rows: value at today's cost, so the admin sees what approving would write off.
const preview = (row: StockAdjustment) => row.items.reduce((sum, i) => sum + (i.costPerUnit ?? 0) * i.qtyChange, 0);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await stockRepository.getStockAdjustments({ search: search.value, status: status.value || undefined, reason: reason.value || undefined, page: page.value, limit: limit.value });
    rows.value = res.adjustments;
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

// ── New adjustment ──
interface Line { productId: number; sku: string; name: string; stockQty: number; qtyChange: number }
const editorOpen = ref(false);
const lines = ref<Line[]>([]);
const form = reactive({ reason: 'damaged' as AdjustmentReason, note: '' });
const saving = ref(false);
const formError = ref('');

const openEditor = () => {
  lines.value = [];
  Object.assign(form, { reason: 'damaged', note: '' });
  formError.value = '';
  editorOpen.value = true;
};

// Damaged/lost take pieces off by default; a count correction starts at +1.
const addLine = (p: Product) => {
  if (lines.value.some((l) => l.productId === p.productId)) return;
  lines.value.push({ productId: p.productId, sku: p.sku, name: p.name, stockQty: p.stockQty ?? 0, qtyChange: form.reason === 'count_correction' ? 1 : -1 });
};

const save = async () => {
  if (lines.value.some((l) => !l.qtyChange)) {
    formError.value = t('adjustment.zero_error');
    return;
  }
  saving.value = true;
  formError.value = '';
  try {
    await stockRepository.createStockAdjustment({
      reason: form.reason,
      note: form.note || undefined,
      items: lines.value.map((l) => ({ productId: l.productId, qtyChange: l.qtyChange })),
    });
    editorOpen.value = false;
    reload();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const decide = async (row: StockAdjustment, decision: 'approve' | 'reject') => {
  const ok = await dialog.confirm({
    message: t(decision === 'approve' ? 'adjustment.approve_confirm' : 'adjustment.reject_confirm', { no: row.adjustmentNo }),
    tone: decision === 'approve' ? 'primary' : 'danger',
    onConfirm: () => stockRepository.decideStockAdjustment(row.adjustmentId, decision),
  });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['stock_adjustment'], () => void load());
</script>
