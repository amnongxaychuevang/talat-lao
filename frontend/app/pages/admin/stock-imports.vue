<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.stockImports')" :subtitle="authStore.isAdmin ? $t('stockImport.subtitle_admin') : $t('stockImport.subtitle_employee')">
      <SearchInput v-model="input" :placeholder="$t('stockImport.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="status" class="input-field w-auto" :aria-label="$t('product.status')" @change="reload">
        <option value="">{{ $t('common.all') }}</option>
        <option v-for="s in ['pending', 'approved', 'rejected']" :key="s" :value="s">{{ $t(`approval.${s}`) }}</option>
      </select>
      <button type="button" class="btn-primary" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('stockImport.add') }}</button>
    </PageHeader>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !imports.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!imports.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('common.no_data') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th>{{ $t('stockImport.no') }}</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('stockImport.items') }}</th>
              <th class="text-right">{{ $t('order.qty') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('stockImport.total_cost') }}</th>
              <th>{{ $t('stockImport.by') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in imports" :key="row.importId">
              <td class="font-mono text-xs font-semibold">{{ row.importNo }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(row.createdAt) }}</td>
              <td class="text-sm max-w-md">
                <span v-for="(i, n) in row.items" :key="i.itemId">{{ n ? ', ' : '' }}{{ i.sku }} ×{{ i.qty }}</span>
                <span v-if="row.note" class="block text-xs text-ink-subtle">{{ row.note }}</span>
              </td>
              <td class="text-right tnum">{{ f.number(row.totalQty) }}</td>
              <td v-if="authStore.isAdmin" class="text-right tnum">{{ f.baht(row.totalCost) }}</td>
              <td class="text-xs">
                {{ row.createdBy }}
                <span v-if="row.approvedBy" class="block text-ink-subtle">→ {{ row.approvedBy }}</span>
              </td>
              <td><StatusBadge :status="row.status" group="approval" /></td>
              <td class="text-right whitespace-nowrap">
                <template v-if="row.status === 'pending'">
                  <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(row)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  <template v-if="authStore.isAdmin">
                    <button type="button" class="btn-primary px-3" @click="decide(row, 'approve')">{{ $t('approval.approve') }}</button>
                    <button type="button" class="btn-ghost px-2 text-danger" @click="decide(row, 'reject')">{{ $t('approval.reject') }}</button>
                  </template>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" />
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.importNo : $t('stockImport.add')" size="xl">
      <form id="import-form" class="flex flex-col gap-4" @submit.prevent="save">
        <ProductPicker @pick="addLine" />
        <p v-if="!lines.length" class="py-6 text-center text-sm text-ink-subtle">{{ $t('stockImport.empty') }}</p>
        <table v-else class="data-table w-full">
          <thead>
            <tr>
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th class="w-28 text-right">{{ $t('order.qty') }}</th>
              <th v-if="authStore.isAdmin" class="w-32 text-right">{{ $t('stockImport.cost_per_unit') }}</th>
              <th v-if="authStore.isAdmin" class="text-right">{{ $t('bill.line_total') }}</th>
              <th class="w-12" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in lines" :key="line.productId">
              <td class="font-mono text-xs">{{ line.sku }}</td>
              <td>{{ line.name }}</td>
              <td class="text-right"><input v-model.number="line.qty" type="number" min="1" class="input-field w-24 text-right tnum" required ></td>
              <td v-if="authStore.isAdmin" class="text-right"><input v-model.number="line.costPerUnit" type="number" min="0" step="0.01" class="input-field w-28 text-right tnum" required ></td>
              <td v-if="authStore.isAdmin" class="text-right tnum">{{ f.baht((line.costPerUnit || 0) * (line.qty || 0)) }}</td>
              <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
            </tr>
          </tbody>
        </table>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <input v-model.trim="note" class="input-field" maxlength="1000" >
        </label>
        <label v-if="authStore.isAdmin && !editing" class="flex items-center gap-2 text-sm"><input v-model="approveNow" type="checkbox" >{{ $t('stockImport.approve_now') }}</label>
        <p v-if="!authStore.isAdmin" class="text-xs text-ink-subtle">{{ $t('stockImport.employee_hint') }}</p>
        <p v-if="formError" role="alert" class="text-sm text-danger">{{ formError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="import-form" class="btn-primary" :disabled="saving || !lines.length">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { backOfficeRepository } from '../../infrastructure/api/BackOfficeRepository';
import type { StockImport } from '../../domain/models/BackOffice';
import type { Product } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();

const imports = ref<StockImport[]>([]);
const total = ref(0);
const page = ref(1);
const limit = 20;
const status = ref(String(route.query.status ?? ''));
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await backOfficeRepository.getStockImports({ search: search.value, status: status.value || undefined, page: page.value, limit });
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

// ── Editor ──
interface Line { productId: number; sku: string; name: string; qty: number; costPerUnit: number }
const editorOpen = ref(false);
const editing = ref<StockImport | null>(null);
const lines = ref<Line[]>([]);
const note = ref('');
const approveNow = ref(false);
const saving = ref(false);
const formError = ref('');

const openEditor = (row: StockImport | null) => {
  editing.value = row;
  lines.value = row ? row.items.map((i) => ({ productId: i.productId, sku: i.sku, name: i.name, qty: i.qty, costPerUnit: i.costPerUnit ?? i.currentCost ?? 0 })) : [];
  note.value = row?.note ?? '';
  approveNow.value = false;
  formError.value = '';
  editorOpen.value = true;
};

const addLine = (p: Product) => {
  const line = lines.value.find((l) => l.productId === p.productId);
  if (line) line.qty += 1;
  else lines.value.push({ productId: p.productId, sku: p.sku, name: p.name, qty: 1, costPerUnit: p.costPrice ?? 0 });
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const items = lines.value.map((l) => ({ productId: l.productId, qty: l.qty, ...(authStore.isAdmin ? { costPerUnit: Number(l.costPerUnit) || 0 } : {}) }));
    if (editing.value) await backOfficeRepository.updateStockImport(editing.value.importId, { items, note: note.value || undefined });
    else await backOfficeRepository.createStockImport({ items, note: note.value || undefined, approveNow: approveNow.value || undefined });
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
    onConfirm: () => backOfficeRepository.decideStockImport(row.importId, decision),
  });
  if (ok) void load();
};

onMounted(load);
</script>
