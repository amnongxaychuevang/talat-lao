<template>
  <div v-if="visible" class="panel px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
    <span :class="['w-9 h-9 rounded-full flex items-center justify-center shrink-0', state === 'on' ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary-ink']">
      <AppIcon :name="state === 'denied' ? 'bellOff' : 'bell'" class="h-5 w-5" />
    </span>

    <div class="flex-1 min-w-[12rem] text-sm">
      <template v-if="state === 'on'">
        <p class="font-semibold">{{ $t('push.on') }}</p>
      </template>
      <template v-else>
        <p class="font-semibold">{{ $t('push.title') }}</p>
        <p class="text-ink-muted">{{ state === 'denied' ? $t('push.denied') : state === 'ios_install' ? $t('push.ios_install') : $t('push.desc') }}</p>
      </template>
    </div>

    <button v-if="state === 'off'" type="button" class="btn-primary" :disabled="busy" @click="turnOn">
      <AppIcon name="bell" class="h-4 w-4" />{{ $t('push.enable') }}
    </button>
    <button v-else-if="state === 'on'" type="button" class="btn-ghost" :disabled="busy" @click="disable">{{ $t('push.disable') }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GuestOrderRef } from '../../infrastructure/api/LiveRepository';
import { usePushNotifications } from '../../composables/usePushNotifications';
import { useDialog } from '../../composables/useDialog';

// "Notify me" for a customer's bills, or (guest) the one bill on the tracking page.
const props = defineProps<{ guest?: GuestOrderRef | null; hideWhenOn?: boolean }>();

const { t } = useI18n();
const dialog = useDialog();
const { state, busy, enable, disable } = usePushNotifications(props.guest ? () => props.guest ?? null : undefined);
const visible = computed(() => !['loading', 'hidden'].includes(state.value) && !(props.hideWhenOn && state.value === 'on'));

const turnOn = async () => {
  try {
    await enable();
  } catch {
    void dialog.error(t('push.failed'));
  }
};
</script>
