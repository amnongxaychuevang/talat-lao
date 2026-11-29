<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex items-center gap-2">
      <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('billing.col_status')" @change="goTo(1)">
        <option value="">{{ $t('billing.all_status') }}</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ $t(`dispute.status_${s}`) }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('dispute.none')" icon="chat" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('billing.col_date') }}</th>
              <th>{{ $t('dispute.order') }}</th>
              <th v-if="authStore.isPlatformAdmin && !authStore.isSupportingShop">{{ $t('billing.col_shop') }}</th>
              <th>{{ $t('dispute.customer') }}</th>
              <th>{{ $t('dispute.reason') }}</th>
              <th>{{ $t('billing.col_status') }}</th>
              <th>{{ $t('dispute.last_message') }}</th>
              <th class="text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in rows" :key="d.disputeId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(d.createdAt) }}</td>
              <td class="font-mono text-sm">{{ d.orderNo }}</td>
              <td v-if="authStore.isPlatformAdmin && !authStore.isSupportingShop">{{ d.shopName }}</td>
              <td>{{ d.customerName }}</td>
              <td>{{ $t(`dispute.reason_${d.reason}`) }}</td>
              <td><span :class="DISPUTE_STATUS_TONE[d.status]">{{ $t(`dispute.status_${d.status}`) }}</span></td>
              <td class="max-w-[260px] truncate text-sm text-ink-muted" :title="d.lastMessage?.body">{{ d.lastMessage ? `${$t(`dispute.side_${d.lastMessage.side}`)}: ${d.lastMessage.body}` : '—' }}</td>
              <td class="text-right"><NuxtLink :to="`/admin/disputes/${d.disputeId}`" class="btn-primary h-8 px-3 text-xs"><AppIcon name="chat" class="h-4 w-4" />{{ $t('dispute.open_thread') }}</NuxtLink></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="() => goTo(1)" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { trustRepository } from '../../../infrastructure/api/TrustRepository';
import { DISPUTE_STATUS_TONE, type DisputeStatus, type DisputeSummary } from '../../../domain/models/Trust';
import { useAuthStore } from '../../../application/stores/auth';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';
import { onLiveWork } from '../../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const STATUSES: DisputeStatus[] = ['open', 'escalated', 'resolved', 'cancelled'];
const authStore = useAuthStore();
const f = useFormat();

// The work first: a shop answers open complaints, the platform decides escalated ones.
const status = ref<DisputeStatus | ''>(authStore.isPlatformAdmin && !authStore.isSupportingShop ? 'escalated' : 'open');
const rows = ref<DisputeSummary[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await trustRepository.listDisputes({ status: status.value, page: page.value });
    rows.value = res.disputes;
    total.value = res.total;
    limit.value = res.limit;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };

onLiveWork(['dispute'], () => void load());
onMounted(load);
</script>
