<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and result filter (failed attempts show password guessing) -->
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="search" class="min-w-0 flex-1 sm:max-w-xs" :placeholder="$t('security.search_placeholder')" @clear="search = ''" />
      <select v-model="result" class="input-field w-auto shrink-0" :aria-label="$t('security.col_result')" @change="goTo(1)">
        <option value="">{{ $t('security.all_results') }}</option>
        <option value="failed">{{ $t('security.only_failed') }}</option>
        <option value="success">{{ $t('security.only_success') }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('security.no_history')" icon="list" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('security.col_time') }}</th>
              <th>{{ $t('security.col_account') }}</th>
              <th>{{ $t('security.col_method') }}</th>
              <th>{{ $t('security.col_result') }}</th>
              <th>{{ $t('security.col_device') }}</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in rows" :key="e.eventId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(e.createdAt) }}</td>
              <td>
                <span class="font-semibold">{{ e.user?.username ?? e.identifier ?? '—' }}</span>
                <span v-if="e.user" class="block text-[11px] text-ink-subtle">{{ $t(`role.${e.user.role}`) }}</span>
              </td>
              <td>{{ $t(`security.method_${e.method}`) }}</td>
              <td>
                <span :class="e.success ? 'badge-success' : 'badge-danger'">{{ e.success ? $t('security.ok') : $t('security.failed') }}</span>
                <span v-if="e.reason" class="ml-1 text-xs text-ink-muted">{{ $t(`security.reason_${e.reason}`) }}</span>
              </td>
              <td class="text-sm">{{ deviceLabel(e.userAgent) }}</td>
              <td class="tnum text-xs text-ink-muted">{{ e.ipAddress || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { securityRepository } from '../../infrastructure/api/SecurityRepository';
import { describeDevice, type SignInEventRow } from '../../domain/models/Security';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const f = useFormat();

const search = ref('');
const result = ref<'' | 'failed' | 'success'>('');
const rows = ref<SignInEventRow[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(50);
const loading = ref(false);
const error = ref('');

const deviceLabel = (ua: string | null) => {
  const d = describeDevice(ua);
  return d.system ? t('security.device_on', { browser: d.browser, system: d.system }) : d.browser;
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await securityRepository.getSignIns({ search: search.value, result: result.value, page: page.value, limit: limit.value });
    rows.value = res.events;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; goTo(1); };

let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => {
  clearTimeout(timer);
  timer = setTimeout(() => goTo(1), 300);
});

onMounted(load);
</script>
