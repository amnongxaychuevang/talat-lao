<template>
  <!-- Second step of signing in: the 6-digit code from the authenticator app, or a recovery code -->
  <form class="w-full max-w-sm mx-auto flex flex-col gap-4" @submit.prevent="submit">
    <div class="text-center flex flex-col items-center gap-2">
      <span class="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center"><AppIcon name="shield" class="h-6 w-6" /></span>
      <h1 class="text-xl font-bold">{{ $t('security.step_title') }}</h1>
      <p class="text-sm text-ink-muted">{{ useRecovery ? $t('security.step_recovery_hint') : $t('security.step_hint') }}</p>
    </div>

    <input
      v-model.trim="code"
      class="input-field text-center text-lg tracking-[0.3em] font-mono tnum"
      :inputmode="useRecovery ? 'text' : 'numeric'"
      :maxlength="useRecovery ? 12 : 6"
      :placeholder="useRecovery ? 'XXXX-XXXX' : '000000'"
      autocomplete="one-time-code"
      :aria-label="$t('security.code')"
      required
      autofocus
    >

    <p v-if="recoveryNotice" class="rounded border border-warning-line bg-warning-soft p-3 text-sm text-warning">{{ recoveryNotice }}</p>
    <FormError :message="authStore.error" />

    <button type="submit" class="btn-primary w-full" :disabled="authStore.loading || !code">
      <AppIcon name="check" class="h-4 w-4" />{{ authStore.loading ? $t('common.loading') : $t('security.verify') }}
    </button>
    <div class="flex items-center justify-between text-sm">
      <button type="button" class="text-primary-ink font-semibold hover:underline" @click="toggleRecovery">
        {{ useRecovery ? $t('security.use_app_code') : $t('security.use_recovery') }}
      </button>
      <button type="button" class="text-ink-muted hover:underline" @click="authStore.cancelTwoFactor()">{{ $t('common.cancel') }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../application/stores/auth';
import type { SessionUser } from '../domain/models/User';

const emit = defineEmits<{ done: [user: SessionUser] }>();
const authStore = useAuthStore();
const { t } = useI18n();

const code = ref('');
const useRecovery = ref(false);
const recoveryNotice = ref('');

const toggleRecovery = () => {
  useRecovery.value = !useRecovery.value;
  code.value = '';
  authStore.error = null;
};

const submit = async () => {
  try {
    const result = await authStore.verifyTwoFactor(code.value);
    // A recovery code was spent: say how many are left before moving on.
    if (result.usedRecoveryCode) {
      recoveryNotice.value = t('security.recovery_used', { n: result.recoveryCodesLeft ?? 0 });
      await new Promise((r) => setTimeout(r, 2500));
    }
    emit('done', result.user);
    authStore.twoFactor = null;
  } catch {
    code.value = '';
  }
};
</script>
