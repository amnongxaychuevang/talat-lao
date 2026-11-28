<template>
  <div class="flex min-w-0">
    <span
      class="inline-flex items-center px-3 rounded-l border border-r-0 border-line-strong bg-surface-2 text-xs sm:text-sm font-semibold text-ink-muted tnum select-none shrink-0"
    >+85620</span>
    <input
      :value="localDigits"
      type="tel"
      inputmode="numeric"
      :required="required"
      :disabled="disabled"
      maxlength="15"
      :placeholder="placeholder"
      autocomplete="tel-national"
      :class="['input-field min-w-0 flex-1 rounded-l-none tnum', inputClass]"
      @input="onInput"
    >
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';

const props = withDefaults(defineProps<{
  modelValue?: string | null;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  inputClass?: string;
}>(), {
  modelValue: '',
  required: false,
  disabled: false,
  placeholder: 'XXXX XXXX',
  inputClass: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const extractLocal = (raw?: string | null): string => {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('85620')) return digits.slice(5, 13);
  if (digits.startsWith('856020')) return digits.slice(6, 14);
  if (digits.startsWith('856')) return digits.slice(3, 11);
  if (digits.startsWith('020')) return digits.slice(3, 11);
  if (digits.startsWith('20') && digits.length >= 10) return digits.slice(2, 10);
  return digits.slice(0, 8);
};

const localDigits = computed(() => extractLocal(props.modelValue));

const onInput = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const clean = extractLocal(target.value);
  const formatted = clean ? `+85620${clean}` : '';
  if (target.value !== clean) target.value = clean;
  emit('update:modelValue', formatted);
};

onMounted(() => {
  if (props.modelValue && !props.modelValue.startsWith('+85620')) {
    const clean = extractLocal(props.modelValue);
    if (clean) emit('update:modelValue', `+85620${clean}`);
  }
});
</script>
