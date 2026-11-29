<template>
  <div class="flex flex-col gap-5 page-enter print-document">
    <!-- Title only on paper; on screen search, dates and Excel sit on the left, add on the right -->
    <PageHeader class="hidden print:flex" :title="$t('nav.cash')" :subtitle="$t('cash.subtitle')" />
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="search" :placeholder="$t('cash.search_placeholder')" @clear="search = ''" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:flex-wrap sm:overflow-visible sm:flex-1 min-w-0">
          <DateRangeBar class="shrink-0" :from="range.from" :to="range.to" @change="setRange" />
          <ExportButtons class="shrink-0" path="/reports/cash/export" :filters="{ from: range.from, to: range.to }" :file-name="`cash-ledger-${range.from}-${range.to}`" printable />
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="openAdjust"><AppIcon name="plus" class="h-4 w-4" />{{ $t('cash.add') }}</button>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading && !ledger" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <template v-else-if="ledger">
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard :label="$t('cash.opening')" :value="f.money(ledger.openingBalance)" icon="bank" />
        <StatCard :label="$t('cash.money_in')" :value="f.money(ledger.moneyIn)" icon="plus" tone="success" />
        <StatCard :label="$t('cash.money_out')" :value="f.money(ledger.moneyOut)" icon="minus" tone="danger" />
        <StatCard :label="$t('cash.closing')" :value="f.money(ledger.closingBalance)" icon="bank" :tone="ledger.closingBalance < 0 ? 'danger' : 'primary'" />
      </section>

      <!-- Like a bank statement, newest first -->
      <section class="panel overflow-hidden">
        <EmptyState v-if="!filtered.length" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th class="w-12">#</th>
                <th>{{ $t('order.date') }}</th>
                <th>{{ $t('cash.type') }}</th>
                <th>{{ $t('cash.ref') }}</th>
                <th>{{ $t('common.note') }}</th>
                <th class="text-right">{{ $t('cash.in') }}</th>
                <th class="text-right">{{ $t('cash.out') }}</th>
                <th class="text-right">{{ $t('cash.balance') }}</th>
                <th class="w-12 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(e, i) in shown" :key="`${e.type}-${e.refId}`">
                <td class="tnum text-ink-subtle">{{ firstIndex + i + 1 }}</td>
                <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(e.date) }}</td>
                <td><span :class="e.amount >= 0 ? 'badge-success' : 'badge-danger'">{{ $t(`cashType.${e.type}`) }}</span></td>
                <td>
                  <NuxtLink v-if="e.type === 'order'" :to="`/admin/orders/${e.refId}`" class="font-mono text-primary-ink">{{ e.ref }}</NuxtLink>
                  <span v-else-if="e.ref" class="font-mono">{{ e.ref }}</span>
                  <span v-else class="text-ink-subtle">—</span>
                </td>
                <td class="max-w-[240px] truncate" :class="e.label ? '' : 'text-ink-subtle'" :title="e.label || undefined">{{ e.label || '—' }}</td>
                <td class="text-right tnum text-success">{{ e.amount >= 0 ? f.money(e.amount) : '' }}</td>
                <td class="text-right tnum text-danger">{{ e.amount < 0 ? f.money(-e.amount) : '' }}</td>
                <td :class="['text-right tnum font-semibold', e.balance < 0 ? 'text-danger' : '']">{{ f.money(e.balance) }}</td>
                <td class="text-right">
                  <button v-if="ADJUSTMENTS.includes(e.type)" type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="removeAdjustment(e.refId)">
                    <AppIcon name="trash" class="h-4 w-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <!-- Pages on screen only: printing shows every line of the range -->
        <PaginationBar
          v-if="filtered.length"
          class="print:hidden"
          :current-page="page"
          :total-pages="Math.ceil(filtered.length / limit)"
          :total="filtered.length"
          :page-size="limit"
          @update:page="page = $event"
          @update:page-size="limit = $event; page = 1"
        />
      </section>
    </template>

    <AppModal v-model:open="adjustOpen" :title="$t('cash.add')" size="sm">
      <form id="adjust-form" class="flex flex-col gap-3" @submit.prevent="saveAdjust">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('cash.type') }}</span>
          <select v-model="adjust.type" class="input-field">
            <option v-for="type in ADJUSTMENTS" :key="type" :value="type">{{ $t(`cashType.${type}`) }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-1">
            <span class="text-sm font-semibold">{{ $t('expense.amount') }}</span>
            <span v-if="adjust.amount" class="text-xs font-bold text-primary tnum">{{ f.money(adjust.amount) }}</span>
          </div>
          <input v-model.number="adjust.amount" type="number" min="0.01" step="0.01" class="input-field tnum" required >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.date') }}</span>
          <input v-model="adjust.occurredAt" type="datetime-local" class="input-field" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <input v-model.trim="adjust.note" class="input-field" maxlength="255" >
        </label>
        <FormError :message="adjustError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="adjustOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="adjust-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import ExportButtons from '../../components/admin/ExportButtons.vue';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DateRangeBar from '../../components/admin/DateRangeBar.vue';
import { reportRepository } from '../../infrastructure/api/ReportRepository';
import type { CashEntryType, CashLedger } from '../../domain/models/Report';
import { useDialog } from '../../composables/useDialog';
import { shopToday, useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const ADJUSTMENTS: CashEntryType[] = ['opening', 'deposit', 'withdraw'];

const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();
const today = shopToday();
const range = reactive({ from: `${today.slice(0, 7)}-01`, to: today });
const ledger = ref<CashLedger | null>(null);
const search = ref('');
const loading = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  const rows = ledger.value?.entries ?? [];
  return q ? rows.filter((e) => `${e.ref ?? ''} ${e.label ?? ''} ${t(`cashType.${e.type}`)}`.toLowerCase().includes(q)) : rows;
});

// The whole range comes at once (each line's running balance is worked out on the server);
// the screen shows it a page at a time, a print shows all of it.
const page = ref(1);
const limit = ref(20);
const printing = ref(false);
const firstIndex = computed(() => (printing.value ? 0 : (page.value - 1) * limit.value));
const shown = computed(() => (printing.value ? filtered.value : filtered.value.slice(firstIndex.value, firstIndex.value + limit.value)));
watch([search, () => range.from, () => range.to], () => { page.value = 1; });
const beforePrint = () => { printing.value = true; };
const afterPrint = () => { printing.value = false; };
onMounted(() => {
  window.addEventListener('beforeprint', beforePrint);
  window.addEventListener('afterprint', afterPrint);
});
onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', beforePrint);
  window.removeEventListener('afterprint', afterPrint);
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    ledger.value = await reportRepository.getCashLedger({ ...range });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const setRange = (r: { from: string; to: string }) => { Object.assign(range, r); void load(); };

const adjustOpen = ref(false);
const saving = ref(false);
const adjustError = ref('');
const adjust = reactive({ type: 'deposit' as 'opening' | 'deposit' | 'withdraw', amount: 0, occurredAt: '', note: '' });

const openAdjust = () => {
  Object.assign(adjust, { type: ledger.value?.entries.length ? 'deposit' : 'opening', amount: 0, occurredAt: '', note: '' });
  adjustError.value = '';
  adjustOpen.value = true;
};

const saveAdjust = async () => {
  saving.value = true;
  adjustError.value = '';
  try {
    await reportRepository.addCashAdjustment({
      type: adjust.type,
      amount: adjust.amount,
      note: adjust.note || undefined,
      // The picker gives shop-local time without a zone; the shop runs on +07:00.
      occurredAt: adjust.occurredAt ? `${adjust.occurredAt}:00+07:00` : undefined,
    });
    adjustOpen.value = false;
    void load();
  } catch (err) {
    adjustError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const removeAdjustment = async (id: number) => {
  const ok = await dialog.confirm({ message: t('cash.delete_confirm'), tone: 'danger', confirmLabel: t('common.delete'), onConfirm: () => reportRepository.deleteCashAdjustment(id) });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['cash_adjustment','expense'], () => void load());
onOrderActivity(() => void load());
</script>
