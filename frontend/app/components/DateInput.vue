<template>
  <div class="relative inline-flex items-center">
    <input
      :value="modelValue"
      type="date"
      :class="['input-field w-full', modelValue ? 'pr-14' : '', inputClass]"
      v-bind="$attrs"
      @change="onChange"
    >
    <button
      v-if="modelValue"
      type="button"
      class="absolute right-8 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink transition-colors"
      :aria-label="$t('common.clear')"
      @click="clear"
    >
      <AppIcon name="close" class="h-3.5 w-3.5" />
    </button>
  </div>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ modelValue: string; inputClass?: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; change: []; clear: [] }>();

const onChange = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
  emit('change');
};

const clear = () => {
  emit('update:modelValue', '');
  emit('change');
  emit('clear');
};
</script>
