<template>
  <div class="max-w-5xl page-enter">
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <div v-else class="grid gap-5 lg:grid-cols-[1fr_20rem] items-start">
      <ul class="panel divide-y divide-line order-2 lg:order-1">
        <li v-for="c in checks" :key="c.key" class="flex items-start gap-3 px-5 py-3">
          <span :class="['mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center', c.ok ? 'bg-success-soft text-success' : c.level === 'required' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning']">
            <AppIcon :name="c.ok ? 'check' : c.level === 'required' ? 'close' : 'alert'" class="h-3.5 w-3.5" />
          </span>
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-sm">
              {{ $t(`readiness.${c.key}`) }}
              <span v-if="!c.ok" :class="['ml-1.5', c.level === 'required' ? 'badge-danger' : 'badge-neutral']">{{ $t(`readiness.level_${c.level}`) }}</span>
            </p>
            <p v-if="!c.ok" class="text-xs text-ink-muted mt-0.5">{{ $t(`readiness.${c.key}_how`) }}</p>
          </div>
          <NuxtLink v-if="!c.ok && FIX[c.key]" :to="FIX[c.key]!" class="btn-secondary !h-8 !min-h-0 px-3 !text-xs shrink-0">{{ $t('readiness.fix') }}</NuxtLink>
        </li>
      </ul>

      <!-- Summary on the right column: how many of the must-haves are done -->
      <section :class="['panel p-5 flex items-center gap-4 order-1 lg:order-2 lg:sticky lg:top-24', missingRequired ? 'border-warning-line' : 'border-success-line']">
        <span :class="['w-11 h-11 shrink-0 rounded-full flex items-center justify-center', missingRequired ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success']">
          <AppIcon :name="missingRequired ? 'alert' : 'check'" class="h-5 w-5" />
        </span>
        <div class="min-w-0">
          <h2 class="font-bold text-sm sm:text-base">{{ missingRequired ? $t('readiness.not_ready', { count: missingRequired }) : $t('readiness.ready') }}</h2>
          <p class="text-xs sm:text-sm text-ink-muted mt-0.5">{{ $t('readiness.summary', { done: checks.filter((c) => c.ok).length, total: checks.length }) }}</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { settingsRepository } from '../../../infrastructure/api/SettingsRepository';
import type { ReadinessCheck } from '../../../domain/models/Settings';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

// Where each item is set (server settings have no page: the hint says what to put in .env).
const FIX: Record<string, string | undefined> = {
  products: '/admin/products', couriers: '/admin/shipping', bank: '/admin/settings/payment', shop_phone: '/admin/settings/payment',
  shop_name: '/admin/settings/shop', logo: '/admin/settings/shop', contact: '/admin/settings/shop',
  page_returns: '/admin/settings/pages?page=returns', page_privacy: '/admin/settings/pages?page=privacy', email: '/admin/settings/shop',
};

const checks = ref<ReadinessCheck[]>([]);
const loading = ref(true);
const error = ref('');
const missingRequired = computed(() => checks.value.filter((c) => !c.ok && c.level === 'required').length);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    checks.value = await settingsRepository.getReadiness();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
onMounted(load);
</script>
