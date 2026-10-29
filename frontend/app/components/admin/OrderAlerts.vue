<template>
  <div class="fixed bottom-4 right-4 z-[115] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]" aria-live="polite">
    <TransitionGroup name="alert">
      <div
        v-for="a in alerts"
        :key="a.id"
        class="panel-float flex items-start gap-3 p-3 cursor-pointer hover:border-primary"
        role="status"
        @click="open(a)"
      >
        <span :class="['w-9 h-9 rounded flex items-center justify-center shrink-0', TONE[a.kind]]">
          <AppIcon :name="ICON[a.kind]" class="h-5 w-5" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-bold">{{ describe(a).title }}</span>
          <span class="block text-xs text-ink-muted truncate">{{ describe(a).body }}</span>
        </span>
        <button type="button" class="text-ink-subtle hover:text-ink" :aria-label="$t('common.close')" @click.stop="$emit('dismiss', a.id)">
          <AppIcon name="close" class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import type { AlertKind, OrderAlert } from '../../composables/useOrderAlerts';

defineProps<{ alerts: OrderAlert[]; describe: (a: OrderAlert) => { title: string; body: string } }>();
const emit = defineEmits<{ dismiss: [id: string] }>();

const router = useRouter();
const ICON: Record<AlertKind, string> = { order: 'cart', slip: 'receipt', pack: 'box' };
const TONE: Record<AlertKind, string> = {
  order: 'bg-primary-soft text-primary-ink',
  slip: 'bg-warning-soft text-warning',
  pack: 'bg-success-soft text-success',
};

const open = (a: OrderAlert) => {
  emit('dismiss', a.id);
  void router.push(a.kind === 'pack' ? `/admin/pack/${a.orderId}` : `/admin/orders/${a.orderId}`);
};
</script>

<style scoped>
.alert-enter-active, .alert-leave-active { transition: opacity 0.2s, transform 0.2s; }
.alert-enter-from, .alert-leave-to { opacity: 0; transform: translateY(8px); }
</style>
