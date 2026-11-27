<template>
  <!-- Password box with a show / hide button (typing on a phone goes wrong easily) -->
  <div class="relative">
    <input
      v-model="model"
      :type="shown ? 'text' : 'password'"
      class="input-field pr-10"
      v-bind="$attrs"
    >
    <button
      type="button"
      class="absolute inset-y-0 right-0 w-10 flex items-center justify-center text-ink-subtle hover:text-ink"
      :aria-label="shown ? $t('auth.hide_password') : $t('auth.show_password')"
      :aria-pressed="shown"
      @click="shown = !shown"
    >
      <AppIcon :name="shown ? 'eye-off' : 'eye'" class="h-4 w-4" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

// Attributes such as required, autocomplete and minlength go to the input, not the wrapper.
defineOptions({ inheritAttrs: false });
const model = defineModel<string>({ default: '' });
const shown = ref(false);
</script>
