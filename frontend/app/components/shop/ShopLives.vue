<template>
  <!-- On air now / coming up: the shop's Facebook Lives and the codes to type ("CF A1 x2") -->
  <section v-if="lives.length" class="flex flex-col gap-3">
    <article v-for="l in lives" :key="l.liveId" :class="['panel p-4 flex flex-col gap-3', l.status === 'live' ? 'border-danger' : '']">
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="l.status === 'live'" class="badge-danger animate-pulse">● {{ $t('live.on_air') }}</span>
        <span v-else class="badge-info">{{ $t('live.coming') }} · {{ f.dateTime(l.startsAt) }}</span>
        <h2 class="font-bold flex-1 min-w-0 truncate">{{ l.title }}</h2>
        <a v-if="l.liveUrl" :href="l.liveUrl" target="_blank" rel="noopener" class="btn-primary h-8 px-3 text-xs"><AppIcon name="external" class="h-4 w-4" />{{ $t('live.watch') }}</a>
      </div>
      <p class="text-xs text-ink-muted">{{ $t('live.how_to_order') }}</p>
      <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="i in l.items" :key="i.productId" class="flex items-center gap-2 rounded border border-line p-2">
          <img v-if="i.imageUrl" :src="media(i.imageUrl) || undefined" alt="" class="w-10 h-10 rounded object-cover shrink-0">
          <span class="font-mono font-bold text-primary-ink w-12 shrink-0">{{ i.code }}</span>
          <span class="flex-1 min-w-0 text-sm truncate">{{ pick(i.name ?? '', i.nameEn ?? null) }}<template v-if="i.color || i.size"> · {{ [i.color, i.size].filter(Boolean).join('/') }}</template></span>
          <span class="text-sm tnum font-semibold shrink-0" :class="i.livePrice !== null ? 'text-danger' : ''">{{ f.money(i.livePrice ?? i.standardPrice ?? 0) }}</span>
        </li>
      </ul>
    </article>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { salesRepository } from '../../infrastructure/api/SalesRepository';
import type { LiveSession } from '../../domain/models/Sales';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useMediaUrl } from '../../composables/useMediaUrl';

const props = defineProps<{ shopId: number }>();
const f = useFormat();
const { pick } = useLocalized();
const media = useMediaUrl();
const lives = ref<LiveSession[]>([]);

onMounted(async () => {
  // Extra information: the shop page works without it.
  lives.value = await salesRepository.getShopLives(props.shopId).catch(() => []);
});
</script>
