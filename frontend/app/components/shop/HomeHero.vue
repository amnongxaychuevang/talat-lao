<template>
  <!-- Shop front opener when the platform has no banners yet: what TalatLao is, two ways in, three promises -->
  <section class="relative -mx-3.5 sm:mx-0 overflow-hidden sm:rounded-xl bg-primary text-white">
    <!-- Soft shapes only for depth; decorative -->
    <div class="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10" aria-hidden="true" />
    <div class="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-white/5" aria-hidden="true" />

    <div class="relative px-5 py-7 sm:px-10 sm:py-10 flex flex-col gap-5 sm:gap-6 max-w-3xl">
      <div class="flex flex-col gap-2">
        <h1 class="text-2xl sm:text-4xl font-extrabold leading-tight">{{ title }}</h1>
        <p class="text-sm sm:text-base text-white/85 leading-relaxed">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap gap-2.5">
        <a href="#categories" class="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-white text-primary-ink font-semibold text-sm hover:bg-white/90">
          <AppIcon name="cart" class="h-4 w-4" />{{ $t('hero.shop_now') }}
        </a>
        <NuxtLink to="/sell" class="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-white/50 text-white font-semibold text-sm hover:bg-white/10">
          <AppIcon name="store" class="h-4 w-4" />{{ $t('hero.open_shop') }}
        </NuxtLink>
      </div>
      <ul class="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 text-sm text-white/90">
        <li v-for="p in POINTS" :key="p.key" class="flex items-center gap-2">
          <span class="grid place-items-center h-8 w-8 rounded-full bg-white/15 shrink-0"><AppIcon :name="p.icon" class="h-4 w-4" /></span>
          {{ $t(`hero.${p.key}`) }}
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useShop } from '../../composables/useShop';

const { t } = useI18n();
const shop = useShop();

const POINTS = [
  { key: 'point_pay', icon: 'shield' },
  { key: 'point_delivery', icon: 'truck' },
  { key: 'point_track', icon: 'clock' },
] as const;

// The platform's own tagline when the admin set one; otherwise the built-in line.
const title = computed(() => t('hero.title'));
const subtitle = computed(() => shop.tagline.value || t('hero.subtitle'));
</script>
