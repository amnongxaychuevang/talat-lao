<template>
  <form class="panel p-5 flex flex-col gap-3" @submit.prevent="submit">
    <h2 class="font-bold">{{ $t('password.change_title') }}</h2>
    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('password.current') }}</span>
      <input v-model="current" type="password" class="input-field" required autocomplete="current-password" >
    </label>
    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('password.new') }}</span>
      <input v-model="next" type="password" class="input-field" required minlength="6" maxlength="100" autocomplete="new-password" >
    </label>
    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold">{{ $t('password.confirm') }}</span>
      <input v-model="again" type="password" class="input-field" required autocomplete="new-password" >
    </label>
    <p v-if="error" role="alert" class="text-sm text-danger">{{ error }}</p>
    <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('password.change_title') }}</button>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { authRepository } from '../infrastructure/api/AuthRepository';
import { useDialog } from '../composables/useDialog';
import { getErrorMessage } from '../utils/errors';

const { t } = useI18n();
const dialog = useDialog();
const current = ref('');
const next = ref('');
const again = ref('');
const saving = ref(false);
const error = ref('');

const submit = async () => {
  error.value = '';
  if (next.value !== again.value) {
    error.value = t('password.mismatch');
    return;
  }
  saving.value = true;
  try {
    await authRepository.changePassword(current.value, next.value);
    current.value = next.value = again.value = '';
    void dialog.success(t('password.changed'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};
</script>
