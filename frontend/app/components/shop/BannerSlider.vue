<template>
  <!-- Shop front banners: swipe or tap the dots; moves on by itself every few seconds
       (not while the visitor points at it, and never for "reduce motion"). -->
  <section
    v-if="banners.length"
    class="relative -mx-3.5 -mt-3.5 sm:mx-0 sm:mt-0"
    :aria-label="$t('banner.region')"
    aria-roledescription="carousel"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
    @focusin="paused = true"
    @focusout="paused = false"
  >
    <div ref="track" class="flex overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none sm:rounded-xl" @scroll.passive="onScroll">
      <div
        v-for="(b, i) in banners"
        :key="b.bannerId"
        class="relative w-full shrink-0 snap-center aspect-[16/9] sm:aspect-[3/1] bg-surface-2"
        role="group"
        aria-roledescription="slide"
        :aria-label="$t('banner.slide', { n: i + 1, total: banners.length })"
      >
        <component :is="b.linkUrl ? (b.linkUrl.startsWith('/') ? NuxtLink : 'a') : 'div'" v-bind="linkProps(b)" class="block h-full w-full">
          <picture>
            <source :srcset="media(bannerSmall(b.imageUrl)) ?? undefined" media="(max-width: 640px)">
            <img :src="media(b.imageUrl) ?? undefined" :alt="pick(b.title ?? '', b.titleEn) || $t('banner.region')" class="h-full w-full object-cover" :loading="i === 0 ? 'eager' : 'lazy'">
          </picture>
        </component>
      </div>
    </div>
    <div v-if="banners.length > 1" class="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
      <button
        v-for="(b, i) in banners"
        :key="b.bannerId"
        type="button"
        :class="['h-2 rounded-full transition-all', i === current ? 'w-6 bg-white' : 'w-2 bg-white/60 hover:bg-white/80']"
        :aria-label="$t('banner.go', { n: i + 1 })"
        :aria-current="i === current"
        @click="go(i)"
      />
    </div>
  </section>
  <!-- No banners yet: a built-in opener so the shop front never starts with a bare list -->
  <HomeHero v-else-if="loaded" />
  <!-- Until we know: a block the size of the hero, so the page does not jump when it arrives -->
  <div v-else class="skeleton !rounded-none sm:!rounded-xl -mx-3.5 -mt-3.5 sm:mx-0 sm:mt-0 h-[194px] sm:h-[173px] md:h-[279px]" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, resolveComponent } from 'vue';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { bannerSmall, type Banner } from '../../domain/models/Banner';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { useLocalized } from '../../composables/useLocalized';
import HomeHero from './HomeHero.vue';

const NuxtLink = resolveComponent('NuxtLink');
const media = useMediaUrl();
const { pick } = useLocalized();
const banners = ref<Banner[]>([]);
const loaded = ref(false);
const track = ref<HTMLElement | null>(null);
const current = ref(0);
const paused = ref(false);
let timer: ReturnType<typeof setInterval> | null = null;

const linkProps = (b: Banner) => {
  if (!b.linkUrl) return {};
  return b.linkUrl.startsWith('/') ? { to: b.linkUrl } : { href: b.linkUrl, target: '_blank', rel: 'noopener noreferrer' };
};

const go = (i: number) => {
  const el = track.value;
  if (!el) return;
  current.value = (i + banners.value.length) % banners.value.length;
  el.scrollTo({ left: current.value * el.clientWidth });
};
const onScroll = () => {
  const el = track.value;
  if (el && el.clientWidth) current.value = Math.round(el.scrollLeft / el.clientWidth);
};

onMounted(async () => {
  try {
    banners.value = await settingsRepository.getBanners();
  } catch {
    banners.value = [];
  }
  loaded.value = true;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (banners.value.length > 1 && !reduceMotion) {
    timer = setInterval(() => { if (!paused.value && !document.hidden) go(current.value + 1); }, 5000);
  }
});
onBeforeUnmount(() => { if (timer) clearInterval(timer); });
</script>
