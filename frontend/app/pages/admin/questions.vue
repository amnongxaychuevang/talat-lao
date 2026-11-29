<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <div class="inline-flex rounded-lg border border-line bg-surface p-0.5" role="tablist">
        <button
          v-for="s in FILTERS"
          :key="s"
          type="button"
          role="tab"
          :aria-selected="status === s"
          :class="['h-9 px-3 rounded-md text-sm font-semibold', status === s ? 'bg-primary text-white' : 'text-ink-muted hover:text-ink']"
          @click="setStatus(s)"
        >
          {{ $t(`questions.filter_${s}`) }}<span v-if="s === 'open' && open" class="ml-1.5 tnum">({{ open }})</span>
        </button>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" icon="chat" :message="$t(status === 'open' ? 'questions.none_open' : 'questions.none_admin')" />
      <ul v-else class="divide-y divide-line">
        <li v-for="q in rows" :key="q.questionId" :class="['p-4 flex flex-col gap-2', q.hidden ? 'opacity-60' : '']">
          <div class="flex items-start gap-3">
            <img v-if="q.product.imageUrl" :src="thumb(q.product.imageUrl) ?? undefined" alt="" class="h-12 w-12 rounded object-cover shrink-0 bg-surface-2">
            <div class="min-w-0 flex-1">
              <NuxtLink :to="`/product/${q.product.productId}#questions`" target="_blank" class="text-sm font-semibold hover:text-primary-ink">
                {{ pick(q.product.name, q.product.nameEn) }}<template v-if="q.product.color || q.product.size"> · {{ [q.product.color, q.product.size].filter(Boolean).join('/') }}</template>
              </NuxtLink>
              <p class="text-xs text-ink-subtle">{{ q.asker }} · {{ f.dateTime(q.createdAt) }}<span v-if="q.hidden" class="ml-1.5 badge-neutral">{{ $t('reviews.hidden') }}</span></p>
            </div>
          </div>
          <p class="text-sm"><span class="font-bold text-primary-ink mr-1.5">{{ $t('questions.q') }}</span>{{ q.question }}</p>

          <form v-if="editing === q.questionId" class="flex flex-col gap-2" @submit.prevent="save(q)">
            <textarea v-model.trim="draft" rows="2" class="input-field" :maxlength="ANSWER_MAX" :placeholder="$t('questions.answer_placeholder')" :aria-label="$t('questions.answer_placeholder')" />
            <div class="flex gap-2">
              <button type="submit" class="btn-primary h-9" :disabled="busy || !draft"><AppIcon name="send" class="h-4 w-4" />{{ $t('questions.send_answer') }}</button>
              <button type="button" class="btn-secondary h-9" @click="editing = null">{{ $t('common.cancel') }}</button>
            </div>
          </form>
          <template v-else>
            <p v-if="q.answer" class="text-sm"><span class="font-bold text-success mr-1.5">{{ $t('questions.a') }}</span>{{ q.answer }}</p>
            <div class="flex flex-wrap gap-2">
              <button type="button" :class="[q.answer ? 'btn-secondary' : 'btn-primary', 'h-9 text-sm']" @click="startAnswer(q)">
                <AppIcon :name="q.answer ? 'edit' : 'chat'" class="h-4 w-4" />{{ q.answer ? $t('questions.edit_answer') : $t('questions.answer') }}
              </button>
              <button v-if="authStore.isAdmin" type="button" class="btn-ghost h-9 text-sm" :disabled="busy" @click="toggleHidden(q)">
                {{ q.hidden ? $t('reviews.show') : $t('reviews.hide') }}
              </button>
            </div>
          </template>
        </li>
      </ul>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="setLimit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useAuthStore } from '../../application/stores/auth';
import { communityRepository } from '../../infrastructure/api/CommunityRepository';
import { ANSWER_MAX, type QuestionFilter, type ShopQuestion } from '../../domain/models/Community';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useThumbUrl } from '../../composables/useMediaUrl';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

// Questions customers asked on this shop's products: open ones first, oldest first, so none waits long.
definePageMeta({ layout: 'admin' });

const FILTERS: QuestionFilter[] = ['open', 'answered', 'all'];
const authStore = useAuthStore();
const f = useFormat();
const { pick } = useLocalized();
const thumb = useThumbUrl();

const rows = ref<ShopQuestion[]>([]);
const total = ref(0);
const open = ref(0);
const page = ref(1);
const limit = ref(20);
const status = ref<QuestionFilter>('open');
const loading = ref(false);
const error = ref('');
const busy = ref(false);
const editing = ref<number | null>(null);
const draft = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await communityRepository.shopQuestions({ status: status.value, page: page.value, limit: limit.value });
    rows.value = res.questions;
    total.value = res.total;
    open.value = res.open;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const setStatus = (s: QuestionFilter) => { status.value = s; page.value = 1; editing.value = null; void load(); };
const goTo = (p: number) => { page.value = p; void load(); };
const setLimit = (n: number) => { limit.value = n; };

const startAnswer = (q: ShopQuestion) => { editing.value = q.questionId; draft.value = q.answer ?? ''; };

const save = async (q: ShopQuestion) => {
  busy.value = true;
  try {
    await communityRepository.answer(q.questionId, draft.value);
    editing.value = null;
    await load();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const toggleHidden = async (q: ShopQuestion) => {
  busy.value = true;
  try {
    await communityRepository.setHidden(q.questionId, !q.hidden);
    await load();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

onMounted(load);
onLiveWork(['product_question'], () => void load());
</script>
