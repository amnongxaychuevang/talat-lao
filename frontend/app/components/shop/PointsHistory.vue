<template>
  <!-- Points balance and every change, newest first (customer's own page and the staff customer page) -->
  <section class="panel overflow-hidden">
    <div class="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-sm text-ink-muted">{{ $t('points.balance') }}</p>
        <p class="text-2xl font-extrabold tnum text-primary-ink">{{ f.number(account?.balance ?? 0) }} <span class="text-sm font-semibold text-ink-muted">{{ $t('points.unit') }}</span></p>
        <p v-if="rules?.enabled && account?.balance" class="text-xs text-ink-subtle">{{ $t('points.worth', { amount: f.money((account.balance) * rules.pointValue) }) }}</p>
      </div>
      <slot name="actions" />
    </div>
    <LoadingSpinner v-if="loading && !account" />
    <p v-else-if="!account?.entries.length" class="px-5 py-4 text-sm text-ink-muted">{{ $t('points.none') }}</p>
    <ul v-else class="divide-y divide-line">
      <li v-for="e in account.entries" :key="e.entryId" class="px-5 py-2.5 flex items-center gap-3 text-sm">
        <span class="flex-1 min-w-0">
          <span class="font-semibold">{{ $t(`points.reason_${e.reason}`) }}</span>
          <span v-if="e.orderNo" class="ml-2 font-mono text-xs text-ink-subtle">{{ e.orderNo }}</span>
          <span v-if="e.note" class="block text-xs text-ink-muted">{{ e.note }}</span>
          <span class="block text-xs text-ink-subtle">{{ f.dateTime(e.createdAt) }}</span>
        </span>
        <span :class="['font-bold tnum', e.points > 0 ? 'text-success' : 'text-danger']">{{ e.points > 0 ? '+' : '' }}{{ f.number(e.points) }}</span>
      </li>
    </ul>
    <PaginationBar v-if="account && account.total > account.limit" :current-page="account.page" :total-pages="Math.ceil(account.total / account.limit)" :total="account.total" :page-size="account.limit" :loading="loading" @update:page="emit('page', $event)" />
  </section>
</template>

<script setup lang="ts">
import type { LoyaltyAccount, LoyaltyRules } from '../../domain/models/Loyalty';
import { useFormat } from '../../composables/useFormat';

defineProps<{ account: LoyaltyAccount | null; rules: LoyaltyRules | null; loading?: boolean }>();
const emit = defineEmits<{ (e: 'page', page: number): void }>();
const f = useFormat();
</script>
