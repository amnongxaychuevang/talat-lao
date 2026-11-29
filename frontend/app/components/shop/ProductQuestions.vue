<template>
  <!-- Questions buyers asked and the shop's answers; a signed-in customer can ask one more -->
  <section id="questions" class="panel p-5 flex flex-col gap-4 scroll-mt-24">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-lg font-bold">{{ $t('questions.title') }}</h2>
      <span v-if="answeredCount" class="text-sm text-ink-muted">{{ $t('questions.count', { count: answeredCount }) }}</span>
    </div>

    <form v-if="canAsk" class="flex flex-col gap-2" @submit.prevent="ask">
      <textarea
        v-model.trim="draft"
        rows="2"
        class="input-field"
        :maxlength="QUESTION_MAX"
        :placeholder="$t('questions.placeholder')"
        :aria-label="$t('questions.placeholder')"
      />
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-ink-subtle">{{ $t('questions.hint') }}</span>
        <button type="submit" class="btn-primary h-9" :disabled="busy || draft.length < QUESTION_MIN">
          <AppIcon name="send" class="h-4 w-4" />{{ $t('questions.ask') }}
        </button>
      </div>
      <FormError :message="error" />
    </form>
    <p v-else-if="!authStore.isAuthenticated" class="text-sm text-ink-muted">
      <NuxtLink :to="{ path: '/login', query: { redirect: `${route.path}#questions` } }" class="font-semibold text-primary-ink hover:underline">{{ $t('questions.sign_in') }}</NuxtLink>
      {{ $t('questions.sign_in_suffix') }}
    </p>

    <p v-if="!questions.length" class="text-sm text-ink-muted">{{ $t('questions.none') }}</p>
    <ul v-else class="flex flex-col divide-y divide-line">
      <li v-for="q in questions" :key="q.questionId" class="py-3 first:pt-0 flex flex-col gap-1.5">
        <p class="text-sm"><span class="font-bold text-primary-ink mr-1.5">{{ $t('questions.q') }}</span>{{ q.question }}</p>
        <p v-if="q.answer" class="text-sm"><span class="font-bold text-success mr-1.5">{{ $t('questions.a') }}</span>{{ q.answer }}</p>
        <p v-else class="text-xs text-warning">{{ $t('questions.waiting') }}</p>
        <p class="text-xs text-ink-subtle">{{ q.mine ? $t('questions.you') : q.asker }} · {{ f.date(q.createdAt) }}</p>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../../application/stores/auth';
import { communityRepository } from '../../infrastructure/api/CommunityRepository';
import { QUESTION_MAX, QUESTION_MIN, type ProductQuestion } from '../../domain/models/Community';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ productId: number }>();
const authStore = useAuthStore();
const route = useRoute();
const f = useFormat();

const questions = ref<ProductQuestion[]>([]);
const draft = ref('');
const busy = ref(false);
const error = ref('');
// Shop staff answer in the back office; customers ask here.
const canAsk = computed(() => authStore.isAuthenticated && !authStore.isStaff);
const answeredCount = computed(() => questions.value.filter((q) => q.answer).length);

async function load() {
  questions.value = await communityRepository.productQuestions(props.productId).catch(() => []);
}

async function ask() {
  busy.value = true;
  error.value = '';
  try {
    const q = await communityRepository.ask(props.productId, draft.value);
    questions.value = [q, ...questions.value];
    draft.value = '';
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
}

onMounted(load);
watch(() => props.productId, load);
</script>
