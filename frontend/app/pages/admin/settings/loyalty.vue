<template>
  <div class="max-w-2xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />
    <form v-else class="panel p-5 flex flex-col gap-4" @submit.prevent="save">
      <label class="flex items-center gap-2 font-semibold"><input v-model="form.enabled" type="checkbox">{{ $t('points.enabled') }}</label>
      <div class="grid gap-3 sm:grid-cols-3">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('points.kip_per_point') }}</span>
          <input v-model.number="form.kipPerPoint" type="number" min="1" step="1000" class="input-field tnum" required>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('points.point_value') }}</span>
          <input v-model.number="form.pointValue" type="number" min="0" step="1" class="input-field tnum" required>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('points.max_percent') }}</span>
          <input v-model.number="form.maxRedeemPercent" type="number" min="0" max="100" step="1" class="input-field tnum" required>
        </label>
      </div>
      <!-- What the numbers mean, worked out for a typical bill -->
      <p class="rounded border border-line bg-surface-2 px-4 py-3 text-sm">
        {{ $t('points.example', {
          bill: f.money(500000),
          earn: f.number(Math.floor(500000 / Math.max(1, form.kipPerPoint))),
          worth: f.money(Math.floor(500000 / Math.max(1, form.kipPerPoint)) * form.pointValue),
          percent: form.maxRedeemPercent,
        }) }}
      </p>
      <p class="text-xs text-ink-subtle">{{ $t('points.rules_hint') }}</p>
      <FormError :message="error" />
      <button type="submit" class="btn-primary self-start" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { loyaltyRepository } from '../../../infrastructure/api/LoyaltyRepository';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();
const form = reactive({ enabled: false, kipPerPoint: 10000, pointValue: 100, maxRedeemPercent: 50 });
const loading = ref(true);
const saving = ref(false);
const error = ref('');

onMounted(async () => {
  try {
    Object.assign(form, await loyaltyRepository.getRules());
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
});

const save = async () => {
  saving.value = true;
  error.value = '';
  try {
    Object.assign(form, await loyaltyRepository.saveRules({ ...form }));
    void dialog.success(t('common.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};
</script>
