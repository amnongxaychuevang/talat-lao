<template>
  <div class="w-full max-w-2xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('points.title')" />
    <p v-if="rules?.enabled" class="text-sm text-ink-muted">{{ $t('points.how', { kip: f.money(rules.kipPerPoint), value: f.money(rules.pointValue), percent: rules.maxRedeemPercent }) }}</p>
    <p v-else-if="rules" class="text-sm text-ink-muted">{{ $t('points.off') }}</p>
    <ErrorState v-if="error" class="panel" :message="error" retry @retry="load(1)" />
    <PointsHistory v-else :account="account" :rules="rules" :loading="loading" @page="load" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import PointsHistory from '../../components/shop/PointsHistory.vue';
import { loyaltyRepository } from '../../infrastructure/api/LoyaltyRepository';
import type { LoyaltyAccount, LoyaltyRules } from '../../domain/models/Loyalty';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

// /account pages need a signed-in customer (middleware/auth.global.ts).
const f = useFormat();
const account = ref<LoyaltyAccount | null>(null);
const rules = ref<LoyaltyRules | null>(null);
const loading = ref(false);
const error = ref('');

const load = async (page = 1) => {
  loading.value = true;
  error.value = '';
  try {
    account.value = await loyaltyRepository.getMine({ page });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

onMounted(async () => {
  void load(1);
  rules.value = await loyaltyRepository.getRules().catch(() => null);
});
</script>
