<template>
  <!-- Follow a shop (told when it goes Live). Guests are sent to sign in first; staff never see it. -->
  <button
    v-if="!authStore.isStaff"
    type="button"
    :class="[state.following ? 'btn-secondary' : 'btn-primary', 'h-9 px-3 text-xs']"
    :aria-pressed="state.following"
    :disabled="busy"
    @click="toggle"
  >
    <AppIcon :name="state.following ? 'check' : 'bell'" class="h-4 w-4" />
    {{ state.following ? $t('follow.following') : $t('follow.follow') }}
    <span v-if="state.followers" class="tnum opacity-80">· {{ f.number(state.followers) }}</span>
  </button>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../application/stores/auth';
import { communityRepository } from '../../infrastructure/api/CommunityRepository';
import type { FollowState } from '../../domain/models/Community';
import { useFormat } from '../../composables/useFormat';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ shopId: number }>();
const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const f = useFormat();
const dialog = useDialog();
const state = reactive<FollowState>({ followers: 0, following: false });
const busy = ref(false);

async function toggle() {
  if (!authStore.isAuthenticated) {
    await router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  busy.value = true;
  try {
    Object.assign(state, state.following ? await communityRepository.unfollow(props.shopId) : await communityRepository.follow(props.shopId));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  // Extra information: the shop page works without it.
  Object.assign(state, await communityRepository.followState(props.shopId).catch(() => ({})));
});
</script>
