<template>
  <main class="min-h-screen bg-surface-2 text-ink flex items-center justify-center px-4 py-12">
    <section class="panel w-full max-w-md p-8 flex flex-col items-center text-center gap-4">
      <span class="w-14 h-14 rounded-2xl flex items-center justify-center" :class="isNotFound ? 'bg-primary-soft text-primary-ink' : 'bg-danger-soft text-danger'">
        <AppIcon :name="isNotFound ? 'search' : 'alert'" class="h-7 w-7" />
      </span>
      <p class="text-sm font-semibold text-ink-muted tnum">{{ statusCode }}</p>
      <h1 class="text-xl font-bold">{{ isNotFound ? $t('error_page.not_found_title') : $t('error_page.error_title') }}</h1>
      <p class="text-sm text-ink-muted">{{ isNotFound ? $t('error_page.not_found_body') : $t('error_page.error_body') }}</p>
      <div class="flex flex-wrap justify-center gap-2 pt-2">
        <button v-if="!isNotFound" type="button" class="btn-secondary" @click="retry"><AppIcon name="refresh" class="h-4 w-4" />{{ $t('error_page.retry') }}</button>
        <button type="button" class="btn-primary" @click="goHome"><AppIcon name="home" class="h-4 w-4" />{{ $t('error_page.go_home') }}</button>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { NuxtError } from '#app';
import { useAuthStore, homeFor } from './application/stores/auth';

const props = defineProps<{ error: NuxtError }>();
const { t } = useI18n();

const statusCode = computed(() => props.error?.statusCode ?? 500);
const isNotFound = computed(() => statusCode.value === 404);
useHead({ title: () => (isNotFound.value ? t('error_page.not_found_title') : t('error_page.error_title')) });

// Back to the signed-in person's own home: the shop, or their back office page.
const goHome = () => clearError({ redirect: homeFor(useAuthStore().role) });
const retry = () => clearError({ redirect: useRoute().fullPath });
</script>
