<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <select v-model="status" class="input-field w-auto" :aria-label="$t('errors.status')" @change="reload">
        <option value="open">{{ $t('errors.open') }}</option>
        <option value="resolved">{{ $t('errors.resolved') }}</option>
        <option value="all">{{ $t('common.all') }}</option>
      </select>
      <select v-model="source" class="input-field w-auto" :aria-label="$t('errors.source')" @change="reload">
        <option value="">{{ $t('errors.all_sources') }}</option>
        <option value="server">{{ $t('errors.source_server') }}</option>
        <option value="browser">{{ $t('errors.source_browser') }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !errors.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!errors.length" icon="check" :message="status === 'open' ? $t('errors.none_open') : $t('errors.none')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('errors.last_seen') }}</th>
              <th>{{ $t('errors.source') }}</th>
              <th>{{ $t('errors.message') }}</th>
              <th>{{ $t('errors.where') }}</th>
              <th class="text-right">{{ $t('errors.count') }}</th>
              <th class="w-32 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in errors" :key="e.errorId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(e.lastSeenAt) }}</td>
              <td><span :class="e.source === 'server' ? 'badge-danger' : 'badge-warning'">{{ $t(`errors.source_${e.source}`) }}</span></td>
              <td class="max-w-md">
                <button type="button" class="block w-full truncate text-left font-mono text-xs hover:text-primary-ink" :title="e.message" @click="shown = e">{{ e.message }}</button>
              </td>
              <td class="font-mono text-xs text-ink-muted">{{ [e.method, e.path].filter(Boolean).join(' ') || '—' }}</td>
              <td class="text-right tnum font-semibold">{{ f.number(e.count) }}</td>
              <td class="text-right">
                <button type="button" :class="e.resolvedAt ? 'btn-ghost px-2 text-sm' : 'btn-secondary px-3 text-sm'" :disabled="busy === e.errorId" @click="toggle(e)">
                  {{ e.resolvedAt ? $t('errors.reopen') : $t('errors.mark_fixed') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>

    <!-- One error in full: where, when, how often, the stack -->
    <AppModal :open="!!shown" :title="$t('errors.detail')" size="lg" @update:open="shown = null">
      <div v-if="shown" class="flex flex-col gap-3 text-sm">
        <p class="font-mono break-words">{{ shown.message }}</p>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt class="text-ink-muted">{{ $t('errors.source') }}</dt><dd>{{ $t(`errors.source_${shown.source}`) }}<template v-if="shown.statusCode"> · {{ shown.statusCode }}</template></dd>
          <dt class="text-ink-muted">{{ $t('errors.where') }}</dt><dd class="font-mono break-all">{{ [shown.method, shown.path].filter(Boolean).join(' ') || '—' }}</dd>
          <dt class="text-ink-muted">{{ $t('errors.count') }}</dt><dd class="tnum">{{ f.number(shown.count) }}</dd>
          <dt class="text-ink-muted">{{ $t('errors.first_seen') }}</dt><dd class="tnum">{{ f.dateTime(shown.firstSeenAt) }}</dd>
          <dt class="text-ink-muted">{{ $t('errors.last_seen') }}</dt><dd class="tnum">{{ f.dateTime(shown.lastSeenAt) }}</dd>
          <template v-if="shown.userAgent"><dt class="text-ink-muted">{{ $t('errors.browser') }}</dt><dd class="text-xs break-all">{{ shown.userAgent }}</dd></template>
        </dl>
        <pre v-if="shown.stack" class="max-h-80 overflow-auto rounded bg-surface-2 p-3 text-xs leading-5 whitespace-pre-wrap break-all">{{ shown.stack }}</pre>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { adminRepository } from '../../infrastructure/api/AdminRepository';
import type { ErrorLog, ErrorStatusFilter } from '../../domain/models/ErrorLog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, refreshBadges } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const f = useFormat();
const errors = ref<ErrorLog[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref<ErrorStatusFilter>('open');
const source = ref('');
const loading = ref(false);
const error = ref('');
const busy = ref<number | null>(null);
const shown = ref<ErrorLog | null>(null);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await adminRepository.getErrorLogs({ status: status.value, source: source.value || undefined, page: page.value, limit: limit.value });
    errors.value = res.errors;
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

const toggle = async (e: ErrorLog) => {
  busy.value = e.errorId;
  try {
    await adminRepository.setErrorResolved(e.errorId, !e.resolvedAt);
    await load();
    refreshBadges();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = null;
  }
};

onMounted(load);
onLiveWork(['error_log'], () => void load());
</script>
