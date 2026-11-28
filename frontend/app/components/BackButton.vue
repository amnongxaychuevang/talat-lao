<template>
  <!-- ← Back: the page the visitor came from; when they opened this page directly, the fallback page -->
  <button
    type="button"
    class="w-8 h-8 -ml-1.5 shrink-0 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface-2 hover:text-ink transition-colors"
    :aria-label="$t('common.back')"
    :title="$t('common.back')"
    @click="goBack"
  >
    <AppIcon name="back" class="h-[18px] w-[18px]" />
  </button>
</template>

<script setup lang="ts">
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router';

const props = withDefaults(defineProps<{ fallback?: RouteLocationRaw }>(), { fallback: '/' });
const router = useRouter();
const route = useRoute();

const goBack = () => {
  const back = typeof window !== 'undefined' ? String(window.history.state?.back ?? '') : '';
  const backPath = back.split('?')[0] || '';
  const blockedBack =
    !backPath ||
    backPath === route.path ||
    backPath === '/admin' ||
    backPath.startsWith('/admin/') ||
    backPath.startsWith('/account') ||
    backPath === '/sell' ||
    (route.path === '/login' && (backPath === '/login' || backPath === '/register' || backPath === '/forgot-password'));

  if (!blockedBack) router.back();
  else void router.push(props.fallback);
};
</script>
