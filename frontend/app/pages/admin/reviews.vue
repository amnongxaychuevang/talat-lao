<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <select v-model="hidden" class="input-field w-auto" :aria-label="$t('reviews.status')" @change="reload">
        <option value="">{{ $t('common.all') }}</option>
        <option value="0">{{ $t('reviews.shown') }}</option>
        <option value="1">{{ $t('reviews.hidden') }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" icon="star" :message="$t('reviews.none_admin')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('order.date') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th>{{ $t('order.customer') }}</th>
              <th>{{ $t('reviews.rating') }}</th>
              <th>{{ $t('reviews.comment') }}</th>
              <th>{{ $t('reviews.status') }}</th>
              <th class="w-28 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="r.reviewId" :class="r.isHidden ? 'opacity-60' : ''">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ f.dateTime(r.createdAt) }}</td>
              <td><NuxtLink :to="`/product/${r.product.productId}`" target="_blank" class="hover:text-primary-ink">{{ r.product.name }}</NuxtLink><span class="block font-mono text-[11px] text-ink-subtle">{{ r.product.sku }}</span></td>
              <td>
                <NuxtLink :to="`/admin/customers/${r.user.userId}`" class="hover:text-primary-ink">{{ r.user.fullName || r.user.username }}</NuxtLink>
                <NuxtLink :to="`/admin/orders/${r.item.orderId}`" class="block text-[11px] text-ink-subtle hover:text-primary-ink">{{ $t('reviews.see_bill') }}</NuxtLink>
              </td>
              <td><StarRating :value="r.rating" /></td>
              <td class="max-w-md text-sm"><span class="line-clamp-2 whitespace-pre-line" :title="r.comment ?? ''">{{ r.comment || '—' }}</span></td>
              <td><span :class="r.isHidden ? 'badge-neutral' : 'badge-success'">{{ r.isHidden ? $t('reviews.hidden') : $t('reviews.shown') }}</span></td>
              <td class="text-right">
                <button type="button" class="btn-secondary px-3 text-sm" :disabled="busy === r.reviewId" @click="toggle(r)"><AppIcon :name="r.isHidden ? 'eye' : 'eye-off'" class="h-3.5 w-3.5" />{{ r.isHidden ? $t('reviews.show') : $t('reviews.hide') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import StarRating from '../../components/shop/StarRating.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { AdminReview } from '../../domain/models/Catalog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const f = useFormat();
const rows = ref<AdminReview[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const hidden = ref<'' | '0' | '1'>('');
const loading = ref(false);
const error = ref('');
const busy = ref<number | null>(null);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getAllReviews({ hidden: hidden.value || undefined, page: page.value, limit: limit.value });
    rows.value = res.reviews;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

// Hiding takes it off the shop at once (and out of the average); showing puts it back.
const toggle = async (r: AdminReview) => {
  busy.value = r.reviewId;
  try {
    await catalogRepository.setReviewHidden(r.reviewId, !r.isHidden);
    await load();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = null;
  }
};

onMounted(load);
onLiveWork(['review'], () => void load());
</script>
