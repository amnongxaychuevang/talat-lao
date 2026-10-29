<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.auditLogs')" :subtitle="$t('audit.subtitle')">
      <SearchInput v-model="input" :placeholder="$t('audit.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="action" class="input-field w-auto" :aria-label="$t('audit.action')" @change="reload">
        <option value="">{{ $t('common.all') }}</option>
        <option v-for="a in ACTIONS" :key="a" :value="a">{{ $t(`auditAction.${a}`) }}</option>
      </select>
    </PageHeader>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !logs.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!logs.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('common.no_data') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('audit.user') }}</th>
              <th>{{ $t('audit.action') }}</th>
              <th>{{ $t('audit.entity') }}</th>
              <th>{{ $t('audit.detail') }}</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in logs" :key="log.auditId">
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(log.createdAt) }}</td>
              <td class="text-sm">{{ log.user?.username ?? $t('order.guest') }}<span v-if="log.user" class="block text-[11px] text-ink-subtle">{{ $t(`role.${log.user.role}`) }}</span></td>
              <td><span class="badge-neutral">{{ $t(`auditAction.${log.action}`) }}</span></td>
              <td class="text-sm font-mono">{{ log.entityType }}<span v-if="log.entityId"> #{{ log.entityId }}</span></td>
              <td class="text-xs text-ink-muted max-w-md"><code class="block truncate" :title="detail(log.detail)">{{ detail(log.detail) }}</code></td>
              <td class="text-xs font-mono text-ink-subtle">{{ log.ipAddress }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { backOfficeRepository } from '../../infrastructure/api/BackOfficeRepository';
import type { AuditLog } from '../../domain/models/BackOffice';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const ACTIONS = ['login', 'login_failed', 'logout', 'create', 'update', 'delete', 'status_change', 'approve', 'reject', 'price_change', 'ban', 'unban', 'slip_upload'];

const f = useFormat();
const logs = ref<AuditLog[]>([]);
const total = ref(0);
const page = ref(1);
const limit = 50;
const action = ref('');
const loading = ref(false);
const error = ref('');

const detail = (value: unknown) => (value == null ? '' : JSON.stringify(value));

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await backOfficeRepository.getAuditLogs({ search: search.value, action: action.value || undefined, page: page.value, limit });
    logs.value = res.logs;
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

onMounted(load);
</script>
