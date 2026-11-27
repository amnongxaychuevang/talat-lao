<template>
  <!-- The one search box of the app: shop header, list filters, pickers, chat.
       Other attributes and listeners (@focus, @keydown.enter, autofocus…) go to the input itself. -->
  <div :class="['relative w-full', block ? '' : 'sm:w-80 lg:w-96']">
    <AppIcon name="search" class="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
    <input
      ref="inputEl"
      :value="modelValue"
      type="search"
      class="search-bar"
      :placeholder="$t('common.search')"
      :aria-label="$t('common.search')"
      v-bind="$attrs"
      @input="onInput"
    >
    <button
      v-if="modelValue"
      type="button"
      class="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink transition-colors"
      :aria-label="$t('common.clear')"
      @click="clear"
    >
      <AppIcon name="close" class="h-4 w-4" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

defineOptions({ inheritAttrs: false });
// `block`: full width of its container (shop header, pickers, side lists); otherwise 20rem from sm, 24rem from lg.
defineProps<{ modelValue: string; placeholder?: string; block?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; input: []; clear: [] }>();

const inputEl = ref<HTMLInputElement | null>(null);

const onInput = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLInputElement).value);
  emit('input');
};
// ✕ empties the box itself; pages may still listen to @clear (e.g. to reload the list).
const clear = () => {
  emit('update:modelValue', '');
  emit('clear');
  inputEl.value?.focus();
};

defineExpose({ focus: () => inputEl.value?.focus() });
</script>
