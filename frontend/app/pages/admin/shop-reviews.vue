<template>
  <div class="flex flex-col gap-5 page-enter">
    <label class="flex items-center gap-2 text-sm font-medium cursor-pointer select-none self-start">
      <input v-model="unanswered" type="checkbox" class="rounded text-primary h-4 w-4" @change="goTo(1)">{{ $t('shop_review.only_unanswered') }}
    </label>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('shop_review.none')" icon="star" />
      <ul v-else class="divide-y divide-line">
        <li v-for="r in rows" :key="r.reviewId" :class="['p-4 flex flex-col gap-2', r.isHidden ? 'opacity-60' : '']">
          <div class="flex flex-wrap items-center gap-2">
            <StarRating :value="r.rating" />
            <span class="text-sm font-semibold">{{ r.reviewer }}</span>
            <span class="text-xs text-ink-muted tnum">{{ f.dateTime(r.createdAt) }} · {{ r.orderNo }}</span>
            <span v-if="showShop" class="text-xs badge-neutral">{{ r.shopName }}</span>
            <span v-if="r.isHidden" class="badge-danger">{{ $t('shop_review.hidden') }}</span>
            <button v-if="authStore.isPlatformAdmin" type="button" class="btn-ghost px-2 text-xs ml-auto" @click="toggleHidden(r)">{{ r.isHidden ? $t('shop_review.show') : $t('shop_review.hide') }}</button>
          </div>
          <p v-if="r.comment" class="text-sm whitespace-pre-line">{{ r.comment }}</p>
          <!-- The shop answers in public -->
          <form v-if="editing === r.reviewId" class="flex flex-col gap-2" @submit.prevent="saveReply(r)">
            <textarea v-model.trim="replyText" rows="2" class="input-field" maxlength="1000" :placeholder="$t('shop_review.reply_hint')" />
            <div class="flex gap-2">
              <button type="submit" class="btn-primary h-8 text-xs" :disabled="busy"><AppIcon name="send" class="h-4 w-4" />{{ $t('common.save') }}</button>
              <button type="button" class="btn-secondary h-8 text-xs" @click="editing = null">{{ $t('common.cancel') }}</button>
            </div>
          </form>
          <div v-else-if="r.reply" class="rounded bg-surface-2 p-2 text-sm flex items-start gap-2">
            <span class="flex-1"><span class="font-semibold">{{ $t('shop_review.shop_reply') }}:</span> {{ r.reply }}</span>
            <button v-if="canReply" type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="startReply(r)"><AppIcon name="edit" class="h-4 w-4" /></button>
          </div>
          <button v-else-if="canReply" type="button" class="btn-secondary self-start h-8 text-xs" @click="startReply(r)"><AppIcon name="chat" class="h-4 w-4" />{{ $t('shop_review.reply') }}</button>
        </li>
      </ul>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="() => goTo(1)" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import StarRating from '../../components/shop/StarRating.vue';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import type { ShopReviewItem } from '../../domain/models/Trust';
import { useAuthStore } from '../../application/stores/auth';
import { useFormat } from '../../composables/useFormat';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const authStore = useAuthStore();
const f = useFormat();
const dialog = useDialog();

// Answering is the shop's job (owner / manager, or the platform admin helping one shop).
const canReply = computed(() => !authStore.isPlatformAdmin || authStore.isSupportingShop);
const showShop = computed(() => authStore.isPlatformAdmin && !authStore.isSupportingShop);

const unanswered = ref(false);
const rows = ref<ShopReviewItem[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await trustRepository.listShopReviews({ unanswered: unanswered.value, page: page.value });
    rows.value = res.reviews;
    total.value = res.total;
    limit.value = res.limit;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };

const editing = ref<number | null>(null);
const replyText = ref('');
const busy = ref(false);
const startReply = (r: ShopReviewItem) => { editing.value = r.reviewId; replyText.value = r.reply ?? ''; };
const saveReply = async (r: ShopReviewItem) => {
  busy.value = true;
  try {
    const updated = await trustRepository.replyShopReview(r.reviewId, replyText.value);
    Object.assign(r, updated);
    editing.value = null;
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
};
const toggleHidden = async (r: ShopReviewItem) => {
  try {
    Object.assign(r, await trustRepository.setShopReviewHidden(r.reviewId, !r.isHidden));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

onMounted(load);
</script>
