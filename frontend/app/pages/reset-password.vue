<template>
  <AuthShell>
    <div class="w-full max-w-sm mx-auto flex flex-col gap-4">
      <div class="text-center">
        <h1 class="text-xl font-bold">{{ $t('auth.reset_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.reset_subtitle') }}</p>
      </div>

      <div v-if="!token" class="rounded-lg border border-danger-line bg-danger-soft p-4 text-sm text-danger">
        {{ $t('auth.reset_invalid_token') }}
      </div>

      <div v-else-if="done" class="rounded-lg border border-success-line bg-success-soft p-4 text-sm text-success flex flex-col gap-2">
        <p class="font-semibold">{{ $t('auth.reset_success') }}</p>
        <NuxtLink to="/login" class="btn-primary self-start">{{ $t('auth.login') }}</NuxtLink>
      </div>

      <form v-else class="flex flex-col gap-4" @submit.prevent="submit">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.password') }}</span>
          <PasswordInput v-model="newPassword" required minlength="6" autocomplete="new-password" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.confirm_password') }}</span>
          <PasswordInput v-model="confirmPassword" required minlength="6" autocomplete="new-password" />
        </label>

        <FormError :message="error" />

        <button type="submit" class="btn-primary w-full" :disabled="busy">
          {{ busy ? $t('common.saving') : $t('auth.reset_submit') }}
        </button>
      </form>

      <NuxtLink to="/login" class="hidden md:inline-flex self-center items-center gap-1.5 text-sm text-ink-muted hover:text-primary-ink">
        <AppIcon name="back" class="h-4 w-4" />{{ $t('auth.login') }}
      </NuxtLink>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AuthShell from '../components/shop/AuthShell.vue';
import PasswordInput from '../components/PasswordInput.vue';
import { authRepository } from '../infrastructure/api/AuthRepository';
import { getErrorMessage } from '../utils/errors';

const route = useRoute();
const { t } = useI18n();
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const newPassword = ref('');
const confirmPassword = ref('');
const busy = ref(false);
const error = ref('');
const done = ref(false);

const submit = async () => {
  if (newPassword.value !== confirmPassword.value) {
    error.value = t('auth.password_mismatch');
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await authRepository.resetPassword(token.value, newPassword.value);
    done.value = true;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};
</script>
