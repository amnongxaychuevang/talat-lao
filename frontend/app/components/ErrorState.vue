<template>
  <!-- The one "could not load" block: same size as EmptyState, with a way to try again -->
  <div role="alert" class="flex flex-col items-center justify-center text-center" :class="compact ? 'py-6 gap-2' : 'py-16 gap-3'">
    <span class="rounded-full bg-danger-soft text-danger flex items-center justify-center" :class="compact ? 'h-9 w-9' : 'h-12 w-12'">
      <AppIcon name="alert" :class="compact ? 'h-4 w-4' : 'h-6 w-6'" />
    </span>
    <p class="text-sm text-danger">{{ message || $t('error_page.error_body') }}</p>
    <button v-if="retry" type="button" class="btn-secondary mt-1" @click="emit('retry')">
      <AppIcon name="refresh" class="h-4 w-4" />{{ $t('error_page.retry') }}
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    message?: string | null;
    /** Show the "try again" button (the page listens to @retry). */
    retry?: boolean;
    compact?: boolean;
  }>(),
  { message: '', retry: false, compact: false }
);
const emit = defineEmits<{ retry: [] }>();
</script>
