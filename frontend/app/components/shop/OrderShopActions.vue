<template>
  <!-- After the bill: talk to the shop, complain about the order, and (once delivered) review the shop -->
  <section class="px-5 py-4 border-t border-line flex flex-col gap-3">
    <div class="flex flex-wrap gap-2">
      <NuxtLink :to="{ path: '/chat', query: { shopId: order.shopId } }" class="btn-secondary h-9">
        <AppIcon name="chat" class="h-4 w-4" />{{ $t('dispute.chat_shop', { shop: shopName }) }}
      </NuxtLink>
      <template v-if="signedIn">
        <NuxtLink v-if="activeDispute" :to="`/account/disputes/${activeDispute.disputeId}`" class="btn-secondary h-9 text-warning">
          <AppIcon name="alert" class="h-4 w-4" />{{ $t('dispute.view_open') }}
        </NuxtLink>
        <button v-else-if="mayOpenDispute(order)" type="button" class="btn-secondary h-9" @click="openForm = true">
          <AppIcon name="flag" class="h-4 w-4" />{{ $t('dispute.report_problem') }}
        </button>
      </template>
    </div>

    <!-- Review the shop: delivered bills, signed-in buyer -->
    <div v-if="signedIn && order.status === 'shipped'" class="rounded-lg border border-line p-3 flex flex-col gap-2">
      <p class="text-sm font-semibold">{{ $t('shop_review.title', { shop: shopName }) }}</p>
      <div class="flex items-center gap-2">
        <StarRating v-model="review.rating" editable />
        <span class="text-xs text-ink-muted">{{ review.rating ? $t(`reviews.label_${review.rating}`) : '' }}</span>
      </div>
      <textarea v-model.trim="review.comment" rows="2" class="input-field" maxlength="1000" :placeholder="$t('shop_review.comment_hint')" />
      <p v-if="savedReview?.reply" class="text-sm rounded bg-surface-2 p-2"><span class="font-semibold">{{ $t('shop_review.shop_reply') }}:</span> {{ savedReview.reply }}</p>
      <FormError :message="reviewError" />
      <button type="button" class="btn-primary self-start h-9" :disabled="!review.rating || savingReview" @click="saveReview">
        <AppIcon name="send" class="h-4 w-4" />{{ savingReview ? $t('common.saving') : savedReview ? $t('shop_review.update') : $t('reviews.send') }}
      </button>
    </div>

    <AppModal v-model:open="openForm" :title="$t('dispute.report_problem')" :subtitle="order.orderNo" size="md">
      <form id="dispute-form" class="flex flex-col gap-3" @submit.prevent="openDispute">
        <p class="text-sm text-ink-muted">{{ $t('dispute.intro') }}</p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('dispute.reason') }}</span>
          <select v-model="form.reason" class="input-field" required>
            <option v-for="r in DISPUTE_REASONS" :key="r" :value="r">{{ $t(`dispute.reason_${r}`) }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('dispute.what_happened') }}</span>
          <textarea v-model.trim="form.message" rows="4" class="input-field" minlength="5" maxlength="2000" required />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('dispute.photo') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field py-1.5" @change="form.image = ($event.target as HTMLInputElement).files?.[0] ?? null">
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="openForm = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="dispute-form" class="btn-primary" :disabled="sending"><AppIcon name="send" class="h-4 w-4" />{{ sending ? $t('billing.sending') : $t('dispute.send') }}</button>
      </template>
    </AppModal>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import StarRating from './StarRating.vue';
import { useAuthStore } from '../../application/stores/auth';
import { useLocalized } from '../../composables/useLocalized';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import { DISPUTE_REASONS, mayOpenDispute, type DisputeReason, type DisputeSummary, type ShopReviewItem } from '../../domain/models/Trust';
import type { Order } from '../../domain/models/Order';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ order: Order }>();
const authStore = useAuthStore();
const { pick } = useLocalized();

// Complaints and reviews need the buyer's own account (a guest tracking by phone can still chat).
// (The server checks the bill is theirs; a bill seen on the tracking page by someone else is refused.)
const signedIn = computed(() => authStore.isAuthenticated && authStore.isCustomer);
const shopName = computed(() => pick(props.order.shopName ?? '', props.order.shopNameEn ?? null));

const activeDispute = ref<DisputeSummary | null>(null);
const openForm = ref(false);
const form = reactive({ reason: 'not_received' as DisputeReason, message: '', image: null as File | null });
const sending = ref(false);
const formError = ref('');

const openDispute = async () => {
  sending.value = true;
  formError.value = '';
  try {
    const dispute = await trustRepository.openDispute(props.order.orderId, form);
    openForm.value = false;
    await navigateTo(`/account/disputes/${dispute.disputeId}`);
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    sending.value = false;
  }
};

const review = reactive({ rating: 0, comment: '' });
const savedReview = ref<ShopReviewItem | null>(null);
const savingReview = ref(false);
const reviewError = ref('');
const saveReview = async () => {
  savingReview.value = true;
  reviewError.value = '';
  try {
    savedReview.value = await trustRepository.saveShopReview(props.order.orderId, { rating: review.rating, comment: review.comment || undefined });
  } catch (err) {
    reviewError.value = getErrorMessage(err);
  } finally {
    savingReview.value = false;
  }
};

onMounted(async () => {
  if (!signedIn.value) return;
  const [disputes, mine] = await Promise.all([
    trustRepository.myDisputes().catch(() => [] as DisputeSummary[]),
    props.order.status === 'shipped' ? trustRepository.getMyShopReview(props.order.orderId).catch(() => null) : Promise.resolve(null),
  ]);
  activeDispute.value = disputes.find((d) => d.orderId === props.order.orderId && (d.status === 'open' || d.status === 'escalated')) ?? null;
  if (mine) {
    savedReview.value = mine;
    Object.assign(review, { rating: mine.rating, comment: mine.comment ?? '' });
  }
});
</script>
