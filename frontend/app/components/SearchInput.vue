<template>
  <div class="relative w-full sm:w-72">
    <AppIcon name="search" class="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
    <input
      :value="modelValue"
      type="search"
      class="search-bar"
      :placeholder="placeholder || $t('common.search')"
      :aria-label="placeholder || $t('common.search')"
      @input="onInput"
    >
    <button
      v-if="modelValue"
      type="button"
      class="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink transition-colors"
      :aria-label="$t('common.clear')"
      @click="$emit('clear')"
    >
      <AppIcon name="close" class="h-4 w-4" />
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{ modelValue: string; placeholder?: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; input: []; clear: [] }>();

const onInput = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
  emit('input');
};
</script>
