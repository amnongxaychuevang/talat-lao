<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and action filter side by side (same layout as the orders page) -->
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="input" :placeholder="$t('audit.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="action" class="input-field w-auto" :aria-label="$t('audit.action')" @change="reload">
        <option value="">{{ $t('common.all') }}</option>
        <option v-for="a in ACTIONS" :key="a" :value="a">{{ $t(`auditAction.${a}`) }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !logs.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!logs.length" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('audit.user') }}</th>
              <th>{{ $t('staff.role') }}</th>
              <th>{{ $t('audit.action') }}</th>
              <th>{{ $t('audit.entity') }}</th>
              <th>{{ $t('audit.detail') }}</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(log, i) in logs" :key="log.auditId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(log.createdAt) }}</td>
              <td :class="log.user ? '' : 'text-ink-subtle'">{{ log.user?.username ?? $t('order.guest') }}</td>
              <td :class="log.user ? 'text-ink-muted' : 'text-ink-subtle'">{{ log.user ? $t(`role.${log.user.role}`) : '—' }}</td>
              <td><span class="badge-neutral">{{ $t(`auditAction.${log.action}`) }}</span></td>
              <td class="font-mono">{{ log.entityType }}<span v-if="log.entityId"> #{{ log.entityId }}</span></td>
              <td class="text-xs text-ink-muted max-w-md"><code class="block truncate" :title="detail(log.detail)">{{ detail(log.detail) }}</code></td>
              <td class="text-xs font-mono text-ink-subtle">{{ log.ipAddress }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { adminRepository } from '../../infrastructure/api/AdminRepository';
import type { AuditLog } from '../../domain/models/AuditLog';
import { useFormat } from '../../composables/useFormat';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const ACTIONS = ['login', 'login_failed', 'logout', 'create', 'update', 'delete', 'status_change', 'approve', 'reject', 'price_change', 'ban', 'unban', 'slip_upload', 'export', 'customer_cancel', 'auto_cancel'];

const f = useFormat();
const logs = ref<AuditLog[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const action = ref('');
const loading = ref(false);
const error = ref('');

const detail = (value: unknown) => (value == null ? '' : JSON.stringify(value));

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await adminRepository.getAuditLogs({ search: search.value, action: action.value || undefined, page: page.value, limit: limit.value });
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
const setLimit = (n: number) => { limit.value = n; };

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['stock_import','stock_adjustment','expense','cash_adjustment','product','product_image','category','coupon','customer','customer_price','staff','shipping_rate','payment_setting'], () => void load());
onOrderActivity(() => void load());
</script>
