<template>
  <!-- Phones: a small bar above the bottom menu offering to put the shop on the home screen -->
  <div v-if="ready && visible" class="md:hidden fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 panel shadow-lg px-3 py-2.5 flex items-center gap-3">
    <img src="/icon-192.png" alt="" class="h-9 w-9 rounded-lg shrink-0">
    <div class="flex-1 min-w-0">
      <p class="text-sm font-semibold">{{ $t('pwa.title') }}</p>
      <p class="text-xs text-ink-muted">{{ canPrompt ? $t('pwa.hint') : $t('pwa.ios_hint') }}</p>
    </div>
    <button v-if="canPrompt" type="button" class="btn-primary h-9 min-h-0 px-3 text-sm shrink-0" @click="install">{{ $t('pwa.install') }}</button>
    <button type="button" class="h-9 w-9 grid place-items-center text-ink-muted shrink-0" :aria-label="$t('common.close')" @click="dismiss"><AppIcon name="close" class="h-4 w-4" /></button>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useInstallApp } from '../../composables/useInstallApp';

const { visible, canPrompt, install, dismiss } = useInstallApp();
// Rendered after mount only: the server cannot know whether the app is installed.
const ready = ref(false);
onMounted(() => { ready.value = true; });
</script>
