<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="search" class="min-w-0 flex-1 sm:max-w-xs" :placeholder="$t('report.search_placeholder')" @clear="search = ''" />
      <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('billing.col_status')" @change="goTo(1)">
        <option value="">{{ $t('billing.all_status') }}</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ $t(`report.status_${s}`) }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('report.none')" icon="flag" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('billing.col_date') }}</th>
              <th>{{ $t('report.product') }}</th>
              <th>{{ $t('billing.col_shop') }}</th>
              <th>{{ $t('report.reason') }}</th>
              <th>{{ $t('report.by') }}</th>
              <th>{{ $t('billing.col_status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="r.reportId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(r.createdAt) }}</td>
              <td>
                <NuxtLink :to="`/product/${r.productId}`" target="_blank" class="font-semibold text-primary-ink hover:underline">{{ r.productName }}</NuxtLink>
                <span class="block text-[11px] text-ink-subtle font-mono">{{ r.productSku }}</span>
                <span v-if="r.productBlocked" class="badge-danger">{{ $t('report.taken_down') }}</span>
              </td>
              <td>{{ r.shopName }}</td>
              <td>
                {{ $t(`report.reason_${r.reason}`) }}
                <span v-if="r.detail" class="block text-xs text-ink-muted max-w-[240px] truncate" :title="r.detail">{{ r.detail }}</span>
              </td>
              <td class="text-sm">{{ r.reporter || r.email || '—' }}</td>
              <td>
                <span :class="REPORT_STATUS_TONE[r.status]">{{ $t(`report.status_${r.status}`) }}</span>
                <span v-if="r.resolution" class="block text-[11px] text-ink-muted max-w-[200px] truncate" :title="r.resolution">{{ r.resolution }}</span>
              </td>
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <template v-if="r.status === 'open'">
                    <button type="button" class="btn-danger h-8 px-3 text-xs" @click="openDecision(r, 'take_down')"><AppIcon name="close" class="h-4 w-4" />{{ $t('report.take_down') }}</button>
                    <button type="button" class="btn-secondary h-8 px-3 text-xs" @click="openDecision(r, 'dismiss')">{{ $t('report.dismiss') }}</button>
                  </template>
                  <button v-else-if="r.productBlocked" type="button" class="btn-secondary h-8 px-3 text-xs" @click="unblock(r)">{{ $t('report.lift') }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="() => goTo(1)" />
    </section>

    <AppModal v-model:open="decisionOpen" :title="decision === 'take_down' ? $t('report.take_down') : $t('report.dismiss')" :subtitle="current?.productName ?? ''" size="md">
      <form id="report-decision" class="flex flex-col gap-3" @submit.prevent="decide">
        <p class="text-sm text-ink-muted">{{ decision === 'take_down' ? $t('report.take_down_hint') : $t('report.dismiss_hint') }}</p>
        <textarea v-model.trim="resolution" rows="3" class="input-field" maxlength="255" :required="decision === 'take_down'" :placeholder="$t('report.resolution')" />
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="decisionOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="report-decision" :class="decision === 'take_down' ? 'btn-danger' : 'btn-primary'" :disabled="busy">{{ decision === 'take_down' ? $t('report.take_down') : $t('report.dismiss') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import { REPORT_STATUS_TONE, type ProductReport, type ReportStatus } from '../../domain/models/Trust';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const STATUSES: ReportStatus[] = ['open', 'actioned', 'dismissed'];
const { t } = useI18n();
const f = useFormat();
const dialog = useDialog();

const search = ref('');
const status = ref<ReportStatus | ''>('open');
const rows = ref<ProductReport[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await trustRepository.listReports({ status: status.value, search: search.value, page: page.value });
    rows.value = res.reports;
    total.value = res.total;
    limit.value = res.limit;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };
let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => goTo(1), 300); });

const decisionOpen = ref(false);
const decision = ref<'take_down' | 'dismiss'>('dismiss');
const current = ref<ProductReport | null>(null);
const resolution = ref('');
const busy = ref(false);
const formError = ref('');
const openDecision = (r: ProductReport, what: 'take_down' | 'dismiss') => {
  current.value = r;
  decision.value = what;
  resolution.value = '';
  formError.value = '';
  decisionOpen.value = true;
};
const decide = async () => {
  if (!current.value) return;
  busy.value = true;
  formError.value = '';
  try {
    if (decision.value === 'take_down') await trustRepository.takeDown(current.value.reportId, resolution.value);
    else await trustRepository.dismissReport(current.value.reportId, resolution.value || undefined);
    decisionOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const unblock = async (r: ProductReport) => {
  const ok = await dialog.confirm({ message: t('report.lift_confirm'), confirmLabel: t('report.lift'), onConfirm: () => trustRepository.unblockProduct(r.productId) });
  if (ok) await load();
};

onMounted(load);
</script>
