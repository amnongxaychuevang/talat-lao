<template>
  <AuthShell>
    <div class="w-full max-w-sm mx-auto flex flex-col gap-4">
      <div class="text-center">
        <h1 class="text-xl font-bold">{{ $t('auth.forgot_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.forgot_subtitle') }}</p>
      </div>

      <div v-if="sent" class="rounded-lg border border-success-line bg-success-soft p-4 text-sm text-success flex flex-col gap-2">
        <p class="font-semibold">{{ $t('auth.forgot_sent') }}</p>
        <NuxtLink to="/login" class="font-semibold underline self-start">{{ $t('auth.login') }}</NuxtLink>
      </div>

      <form v-else class="flex flex-col gap-4" @submit.prevent="submit">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.forgot_identifier') }}</span>
          <input
            v-model.trim="identifier"
            class="input-field"
            required
            autofocus
            :placeholder="$t('auth.forgot_identifier_placeholder')"
          >
        </label>

        <FormError :message="error" />

        <button type="submit" class="btn-primary w-full" :disabled="busy">
          {{ busy ? $t('common.loading') : $t('auth.forgot_send') }}
        </button>
      </form>

      <div v-if="whatsappLink" class="border-t border-line pt-3 text-center text-xs text-ink-muted flex flex-col gap-1.5">
        <p>{{ emailDisabled ? $t('auth.forgot_smtp_off') : $t('auth.forgot_whatsapp_hint') }}</p>
        <a :href="whatsappLink" target="_blank" rel="noopener" class="font-semibold text-primary-ink hover:underline">
          {{ $t('auth.forgot_whatsapp_btn') }}
        </a>
      </div>

      <NuxtLink to="/login" class="hidden md:inline-flex self-center items-center gap-1.5 text-sm text-ink-muted hover:text-primary-ink">
        <AppIcon name="back" class="h-4 w-4" />{{ $t('auth.login') }}
      </NuxtLink>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AuthShell from '../components/shop/AuthShell.vue';
import { authRepository } from '../infrastructure/api/AuthRepository';
import { settingsRepository } from '../infrastructure/api/SettingsRepository';
import { whatsappNumber } from '../domain/models/Order';
import { getErrorMessage } from '../utils/errors';

const { t } = useI18n();
const identifier = ref('');
const busy = ref(false);
const error = ref('');
const sent = ref(false);
const emailDisabled = ref(false);
const shopPhone = ref<string | null>(null);

onMounted(async () => {
  try {
    shopPhone.value = whatsappNumber((await settingsRepository.getPayment()).shopPhone);
  } catch {
    // Fallback stays hidden if shop phone is unavailable.
  }
});

const whatsappLink = computed(() => shopPhone.value
  ? `https://wa.me/${shopPhone.value}?text=${encodeURIComponent(t('auth.forgot_message', { username: identifier.value || '…' }))}`
  : null);

const submit = async () => {
  busy.value = true;
  error.value = '';
  try {
    const res = await authRepository.forgotPassword(identifier.value);
    if (!res.emailEnabled) {
      emailDisabled.value = true;
      error.value = t('auth.forgot_smtp_off');
    } else {
      sent.value = true;
    }
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};
</script>
