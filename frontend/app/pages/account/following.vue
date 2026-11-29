<template>
  <div class="flex flex-col gap-4 max-w-3xl w-full mx-auto">
    <div class="flex items-center gap-2">
      <BackButton fallback="/account/profile" />
      <h1 class="text-lg sm:text-xl font-bold">{{ $t('follow.my_title') }}</h1>
    </div>

    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" class="panel" :message="error" retry @retry="load" />
    <EmptyState v-else-if="!shops.length" class="panel" icon="store" :message="$t('follow.none')">
      <NuxtLink to="/" class="btn-primary">{{ $t('shop.back_home') }}</NuxtLink>
    </EmptyState>
    <ul v-else class="panel divide-y divide-line">
      <li v-for="s in shops" :key="s.shopId" class="flex items-center gap-3 px-4 py-3">
        <NuxtLink :to="`/shop/${s.slug}`" class="flex items-center gap-3 min-w-0 flex-1">
          <span class="h-11 w-11 rounded-full overflow-hidden border border-line bg-primary-soft text-primary-ink grid place-items-center font-bold shrink-0">
            <img v-if="s.logoUrl" :src="media(s.logoUrl) ?? undefined" alt="" class="h-full w-full object-cover">
            <template v-else>{{ s.name.slice(0, 1) }}</template>
          </span>
          <span class="min-w-0">
            <span class="block font-semibold truncate">{{ pick(s.name, s.nameEn) }}</span>
            <span v-if="s.liveNow" class="badge-danger">{{ $t('live.on_air') }}</span>
            <span v-else class="text-xs text-ink-subtle">{{ $t('follow.since', { date: f.date(s.since) }) }}</span>
          </span>
        </NuxtLink>
        <button type="button" class="btn-secondary h-9 text-xs shrink-0" :disabled="busy === s.shopId" @click="unfollow(s.shopId)">{{ $t('follow.unfollow') }}</button>
      </li>
    </ul>
    <p class="text-xs text-ink-subtle">{{ $t('follow.how') }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { communityRepository } from '../../infrastructure/api/CommunityRepository';
import type { FollowedShop } from '../../domain/models/Community';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { getErrorMessage } from '../../utils/errors';

// The shops I follow: they tell me when they go Live (on this device once notifications are on).
const f = useFormat();
const { pick } = useLocalized();
const media = useMediaUrl();
const shops = ref<FollowedShop[]>([]);
const loading = ref(true);
const error = ref('');
const busy = ref<number | null>(null);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    shops.value = await communityRepository.myFollows();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
}

async function unfollow(shopId: number) {
  busy.value = shopId;
  try {
    await communityRepository.unfollow(shopId);
    shops.value = shops.value.filter((s) => s.shopId !== shopId);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = null;
  }
}

onMounted(load);
</script>
