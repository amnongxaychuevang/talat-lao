<template>
  <span class="inline-flex items-center gap-2.5 min-w-0">
    <!-- Mark: a shopping bag with a rising sales line ("sells well") -->
    <svg :class="['shrink-0', size === 'md' ? 'w-9 h-9' : 'w-8 h-8']" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: rgb(var(--primary))" />
          <stop offset="1" style="stop-color: rgb(var(--primary-hover))" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" :fill="`url(#${gradientId})`" />
      <path d="M13 12.5V11a3 3 0 0 1 6 0v1.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" />
      <path d="M8.8 12.5h14.4l-1.1 10.6a2.2 2.2 0 0 1-2.2 2H12.1a2.2 2.2 0 0 1-2.2-2z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" />
      <path d="M12.3 21l2.6-2.6 2 1.6 3-3.2" fill="none" stroke="#FBBF24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M17.9 16.8h2v2" fill="none" stroke="#FBBF24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span v-if="!markOnly" class="min-w-0">
      <span :class="['block font-extrabold tracking-tight leading-tight text-primary-ink', size === 'md' ? 'text-lg' : 'text-base']">{{ $t('layout.brand') }}</span>
      <span v-if="tagline" class="block text-[11px] font-semibold text-ink-muted truncate">{{ tagline }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { useId } from 'vue';

withDefaults(defineProps<{ size?: 'sm' | 'md'; markOnly?: boolean; tagline?: string }>(), {
  size: 'sm',
  markOnly: false,
  tagline: undefined,
});

// Each logo on the page needs its own gradient id.
const gradientId = `brand-grad-${useId()}`;
</script>
