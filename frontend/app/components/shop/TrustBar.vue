<template>
  <!-- Why it is safe to buy here, from the shop's own settings: couriers, bank, order tracking -->
  <!-- Phones: three small tiles in one row (icon + title); wider: icon beside title and hint -->
  <section class="grid grid-cols-3 gap-2">
    <div v-if="couriers.length" class="panel trust-item">
      <span class="trust-icon"><AppIcon name="truck" class="h-5 w-5" /></span>
      <span class="min-w-0">
        <span class="block text-xs sm:text-sm font-semibold leading-snug">{{ $t('shop.trust_delivery') }}</span>
        <span class="hidden sm:block text-xs text-ink-muted truncate">{{ couriers.join(' · ') }}</span>
      </span>
    </div>
    <div class="panel trust-item">
      <span class="trust-icon"><AppIcon name="bank" class="h-5 w-5" /></span>
      <span class="min-w-0">
        <span class="block text-xs sm:text-sm font-semibold leading-snug">{{ $t('shop.trust_payment') }}</span>
        <span class="hidden sm:block text-xs text-ink-muted truncate">{{ bankName ? `${bankName} · ${$t('shop.trust_payment_hint')}` : $t('shop.trust_payment_hint') }}</span>
      </span>
    </div>
    <NuxtLink to="/track" class="panel trust-item hover:border-primary">
      <span class="trust-icon"><AppIcon name="receipt" class="h-5 w-5" /></span>
      <span class="min-w-0">
        <span class="block text-xs sm:text-sm font-semibold leading-snug">{{ $t('shop.trust_track') }}</span>
        <span class="hidden sm:block text-xs text-ink-muted truncate">{{ $t('shop.trust_track_hint') }}</span>
      </span>
    </NuxtLink>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';

const { t } = useI18n();
const couriers = ref<string[]>([]);
const bankName = ref<string | null>(null);

onMounted(async () => {
  // Each half is optional: the bar still shows what it could load.
  const [rates, payment] = await Promise.allSettled([catalogRepository.getShippingRates(), settingsRepository.getPayment()]);
  if (rates.status === 'fulfilled') {
    couriers.value = rates.value.filter((r) => r.courier !== 'pickup').map((r) => r.label || t(`courier.${r.courier}`));
  }
  if (payment.status === 'fulfilled') bankName.value = payment.value.bankName;
});
</script>

<style scoped lang="postcss">
.trust-item {
  @apply flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 px-2 sm:px-4 py-3 text-center sm:text-left transition-colors;
}
.trust-icon {
  @apply w-9 h-9 shrink-0 rounded-full bg-primary-soft text-primary-ink flex items-center justify-center;
}
</style>
