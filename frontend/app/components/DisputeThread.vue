<template>
  <div class="flex flex-col gap-4">
    <LoadingSpinner v-if="loading && !thread" />
    <ErrorState v-else-if="error && !thread" :message="error" retry @retry="load" />
    <template v-else-if="thread">
      <!-- What the complaint is about -->
      <section class="panel p-5 flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="font-bold flex-1">{{ $t(`dispute.reason_${d.reason}`) }}</h2>
          <span :class="DISPUTE_STATUS_TONE[d.status]">{{ $t(`dispute.status_${d.status}`) }}</span>
        </div>
        <p class="text-sm text-ink-muted tnum">
          {{ $t('dispute.order') }} <span class="font-semibold text-ink">{{ d.orderNo }}</span> · {{ d.shopName }}
          <template v-if="d.orderTotal !== null"> · {{ f.money(d.orderTotal) }}</template>
          · {{ f.dateTime(d.createdAt) }}
        </p>
        <p v-if="thread.side !== 'customer'" class="text-sm">{{ $t('dispute.customer') }}: <span class="font-semibold">{{ d.customerName }}</span><template v-if="thread.customerPhone"> · <a :href="`tel:${thread.customerPhone}`" class="text-primary-ink tnum">{{ thread.customerPhone }}</a></template></p>
        <p v-if="d.status === 'escalated'" class="rounded border border-warning-line bg-warning-soft p-2 text-sm text-warning">{{ $t('dispute.escalated_note') }}</p>
        <p v-if="d.resolution" class="rounded border border-line bg-surface-2 p-2 text-sm"><span class="font-semibold">{{ $t('dispute.decision') }}:</span> {{ d.resolution }}</p>
      </section>

      <!-- The conversation -->
      <section class="panel p-4 flex flex-col gap-3">
        <div v-for="m in thread.messages" :key="m.messageId" :class="['flex', m.side === thread.side ? 'justify-end' : 'justify-start']">
          <div :class="['max-w-[85%] rounded-lg px-3 py-2 text-sm flex flex-col gap-1', bubbleTone(m.side)]">
            <span class="text-[11px] font-semibold opacity-80">{{ $t(`dispute.side_${m.side}`) }} · {{ f.dateTime(m.createdAt) }}</span>
            <p v-if="m.body" class="whitespace-pre-line break-words">{{ m.body }}</p>
            <button v-if="m.hasImage && !images[m.messageId]" type="button" class="self-start text-xs underline" @click="showImage(m.messageId)">{{ $t('dispute.show_photo') }}</button>
            <a v-if="images[m.messageId]" :href="images[m.messageId]" target="_blank" rel="noopener"><img :src="images[m.messageId]" :alt="$t('dispute.photo')" class="rounded max-h-64"></a>
          </div>
        </div>

        <form v-if="thread.can.message" class="flex flex-col gap-2 border-t border-line pt-3" @submit.prevent="send">
          <textarea v-model.trim="body" rows="3" class="input-field" maxlength="2000" :placeholder="$t('dispute.write')" />
          <div class="flex flex-wrap items-center gap-2">
            <label class="btn-secondary cursor-pointer h-9">
              <AppIcon name="image" class="h-4 w-4" />{{ image ? image.name : $t('dispute.add_photo') }}
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="image = ($event.target as HTMLInputElement).files?.[0] ?? null">
            </label>
            <button type="submit" class="btn-primary h-9 ml-auto" :disabled="busy || (!body && !image)"><AppIcon name="send" class="h-4 w-4" />{{ $t('dispute.send_message') }}</button>
          </div>
        </form>
        <FormError :message="error" />
      </section>

      <!-- Next steps for this side -->
      <section v-if="thread.can.escalate || thread.can.resolve || thread.can.cancel" class="panel p-4 flex flex-col gap-2">
        <textarea v-if="thread.side === 'platform'" v-model.trim="note" rows="2" class="input-field" maxlength="2000" :placeholder="$t('dispute.decision_hint')" />
        <div class="flex flex-wrap gap-2">
          <button v-if="thread.can.escalate" type="button" class="btn-secondary" :disabled="busy" @click="move('escalate')"><AppIcon name="shield" class="h-4 w-4" />{{ $t('dispute.escalate') }}</button>
          <button v-if="thread.can.resolve" type="button" class="btn-primary" :disabled="busy" @click="move('resolve')"><AppIcon name="check" class="h-4 w-4" />{{ thread.side === 'platform' ? $t('dispute.decide') : $t('dispute.settled') }}</button>
          <button v-if="thread.can.cancel" type="button" class="btn-secondary text-danger" :disabled="busy" @click="move('cancel')">{{ $t('dispute.withdraw') }}</button>
        </div>
        <p class="text-xs text-ink-subtle">{{ $t(`dispute.help_${thread.side}`) }}</p>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { trustRepository } from '../infrastructure/api/TrustRepository';
import { DISPUTE_STATUS_TONE, type DisputeSide, type DisputeThread } from '../domain/models/Trust';
import { useDialog } from '../composables/useDialog';
import { useFormat } from '../composables/useFormat';
import { getErrorMessage } from '../utils/errors';

const props = defineProps<{ disputeId: number }>();
const { t } = useI18n();
const f = useFormat();
const dialog = useDialog();

const thread = ref<DisputeThread | null>(null);
const d = computed(() => thread.value!.dispute);
const loading = ref(true);
const error = ref('');
const busy = ref(false);
const body = ref('');
const note = ref('');
const image = ref<File | null>(null);
const images = reactive<Record<number, string>>({});

const bubbleTone = (side: DisputeSide) =>
  side === 'platform' ? 'bg-warning-soft text-ink border border-warning-line'
    : side === (thread.value?.side ?? 'customer') ? 'bg-primary text-white'
      : 'bg-surface-2 text-ink border border-line';

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    thread.value = await trustRepository.getDispute(props.disputeId);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const send = async () => {
  busy.value = true;
  error.value = '';
  try {
    await trustRepository.sendDisputeMessage(props.disputeId, body.value, image.value);
    body.value = '';
    image.value = null;
    await load();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const CONFIRM: Record<'escalate' | 'cancel' | 'resolve', string> = {
  escalate: 'dispute.escalate_confirm',
  cancel: 'dispute.withdraw_confirm',
  resolve: 'dispute.settled_confirm',
};
const move = async (action: 'escalate' | 'cancel' | 'resolve') => {
  const isDecision = action === 'resolve' && thread.value?.side === 'platform';
  const ok = await dialog.confirm({
    message: t(isDecision ? 'dispute.decide_confirm' : CONFIRM[action]),
    tone: action === 'cancel' ? 'danger' : 'primary',
    onConfirm: () => trustRepository.moveDispute(props.disputeId, action, note.value || undefined),
  });
  if (ok) {
    note.value = '';
    await load();
  }
};

const showImage = async (messageId: number) => {
  try {
    images[messageId] = await trustRepository.disputeImageUrl(props.disputeId, messageId);
  } catch (err) {
    error.value = getErrorMessage(err);
  }
};

// New messages from the other side: look again every 20 seconds while the page is open.
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(async () => {
  await load();
  timer = setInterval(() => { if (!busy.value && !document.hidden) void trustRepository.getDispute(props.disputeId).then((t2) => { thread.value = t2; }).catch(() => undefined); }, 20000);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  Object.values(images).forEach((u) => URL.revokeObjectURL(u));
});
</script>
