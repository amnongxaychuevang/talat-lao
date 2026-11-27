<template>
  <span class="inline-flex items-center gap-2.5 min-w-0">
    <!-- Mark: uploaded shop logo or the neutral Blue & Gold marketplace icon -->
    <img :src="logo || '/platform-icon.png'" alt="" :class="['shrink-0 rounded-lg object-contain', size === 'md' ? 'w-9 h-9' : 'w-9 h-9']">
    <span v-if="!markOnly" class="min-w-0">
      <span :class="['block font-extrabold tracking-tight leading-tight text-primary-ink', size === 'md' ? 'text-lg' : 'text-base']">{{ name }}</span>
      <span v-if="tagline" class="block text-[11px] font-semibold text-ink-muted truncate">{{ tagline }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { useShop } from '../composables/useShop';

const { name, logo } = useShop();

withDefaults(defineProps<{ size?: 'sm' | 'md'; markOnly?: boolean; tagline?: string }>(), {
  size: 'sm',
  markOnly: false,
  tagline: undefined,
});
</script>
