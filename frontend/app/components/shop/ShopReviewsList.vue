<template>
  <!-- What buyers said about the shop (only buyers of delivered orders can write one) -->
  <section class="panel p-5 flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <h2 class="text-lg font-bold">{{ $t('shop_review.list_title') }}</h2>
      <span v-if="summary.count" class="inline-flex items-center gap-2">
        <StarRating :value="summary.average ?? 0" size="md" />
        <span class="font-bold tnum">{{ summary.average?.toFixed(1) }}</span>
        <span class="text-sm text-ink-muted">{{ $t('reviews.count', { count: summary.count }) }}</span>
      </span>
    </div>
    <p v-if="!loading && !reviews.length" class="text-sm text-ink-muted">{{ $t('shop_review.none_yet') }}</p>
    <ul class="flex flex-col divide-y divide-line">
      <li v-for="r in reviews" :key="r.reviewId" class="py-3 flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <StarRating :value="r.rating" />
          <span class="text-sm font-semibold">{{ r.reviewer }}</span>
          <span class="text-xs text-ink-subtle tnum">{{ f.date(r.createdAt) }}</span>
        </div>
        <p v-if="r.comment" class="text-sm whitespace-pre-line">{{ r.comment }}</p>
        <p v-if="r.reply" class="text-sm rounded bg-surface-2 p-2"><span class="font-semibold">{{ $t('shop_review.shop_reply') }}:</span> {{ r.reply }}</p>
      </li>
    </ul>
    <button v-if="reviews.length < total" type="button" class="btn-secondary self-center" :disabled="loading" @click="more">{{ $t('shop.load_more') }}</button>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import StarRating from './StarRating.vue';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import type { RatingSummary, ShopReviewItem } from '../../domain/models/Trust';
import { useFormat } from '../../composables/useFormat';

const props = defineProps<{ shopId: number }>();
const f = useFormat();

const summary = ref<RatingSummary>({ average: null, count: 0 });
const reviews = ref<ShopReviewItem[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(true);

const load = async () => {
  loading.value = true;
  try {
    const res = await trustRepository.getShopReviews(props.shopId, page.value);
    summary.value = res.summary;
    reviews.value = page.value === 1 ? res.reviews : [...reviews.value, ...res.reviews];
    total.value = res.total;
  } catch {
    // Reviews are extra: the shop page works without them.
  } finally {
    loading.value = false;
  }
};
const more = () => { page.value += 1; void load(); };
onMounted(load);
</script>
