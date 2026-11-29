<template>
  <div class="w-full max-w-2xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <NuxtLink to="/account/orders" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('dispute.my_title')" />
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <EmptyState v-else-if="!disputes.length" class="panel" :message="$t('dispute.none_mine')" icon="chat" />
    <ul v-else class="flex flex-col gap-2">
      <li v-for="d in disputes" :key="d.disputeId">
        <NuxtLink :to="`/account/disputes/${d.disputeId}`" class="panel p-4 flex flex-col gap-1 hover:bg-surface-2">
          <div class="flex items-center gap-2">
            <span class="font-semibold flex-1 truncate">{{ $t(`dispute.reason_${d.reason}`) }} · {{ d.orderNo }}</span>
            <span :class="DISPUTE_STATUS_TONE[d.status]">{{ $t(`dispute.status_${d.status}`) }}</span>
          </div>
          <p class="text-xs text-ink-muted">{{ d.shopName }} · {{ f.dateTime(d.updatedAt ?? d.createdAt) }}</p>
          <p v-if="d.lastMessage" class="text-sm text-ink-muted truncate">{{ $t(`dispute.side_${d.lastMessage.side}`) }}: {{ d.lastMessage.body }}</p>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { trustRepository } from '../../../infrastructure/api/TrustRepository';
import { DISPUTE_STATUS_TONE, type DisputeSummary } from '../../../domain/models/Trust';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';

// The customer's complaints about their orders (/account needs a signed-in customer).
const f = useFormat();
const disputes = ref<DisputeSummary[]>([]);
const loading = ref(true);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    disputes.value = await trustRepository.myDisputes();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
onMounted(load);
</script>
