<template>
  <!-- Time left until a promotion or deal ends: "2 ວັນ 04:12:09" / "04:12:09" -->
  <span v-if="left > 0" class="tnum" :aria-label="$t('flash.ends_in', { time: text })">{{ text }}</span>
  <span v-else-if="showEnded" class="text-ink-subtle">{{ $t('flash.ended') }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNow } from '../../composables/useNow';

const props = withDefaults(defineProps<{ endsAt: string | Date; showEnded?: boolean }>(), { showEnded: false });
const { t } = useI18n();
const now = useNow();

const left = computed(() => Math.max(0, new Date(props.endsAt).getTime() - now.value));
const two = (n: number) => String(n).padStart(2, '0');
const text = computed(() => {
  const s = Math.floor(left.value / 1000);
  const days = Math.floor(s / 86400);
  const clock = `${two(Math.floor((s % 86400) / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return days > 0 ? `${t('flash.days', { n: days })} ${clock}` : clock;
});
</script>
