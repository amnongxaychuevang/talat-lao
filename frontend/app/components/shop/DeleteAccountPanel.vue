<template>
  <!-- Close my account (privacy policy): customers only; past bills stay with the shops, unlinked -->
  <section class="panel p-4 sm:p-5 flex flex-col gap-3 border-danger/40">
    <button type="button" class="flex items-center justify-between gap-2 text-left" :aria-expanded="open" @click="open = !open">
      <span>
        <span class="block font-bold text-danger">{{ $t('account_delete.title') }}</span>
        <span class="block text-xs text-ink-muted">{{ $t('account_delete.subtitle') }}</span>
      </span>
      <AppIcon name="back" :class="['h-4 w-4 shrink-0 text-ink-muted transition-transform', open ? 'rotate-90' : '-rotate-90']" />
    </button>
    <form v-if="open" class="flex flex-col gap-3" @submit.prevent="submit">
      <ul class="text-sm text-ink-muted list-disc pl-5 flex flex-col gap-1">
        <li>{{ $t('account_delete.removed') }}</li>
        <li>{{ $t('account_delete.kept') }}</li>
        <li>{{ $t('account_delete.final') }}</li>
      </ul>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('account_delete.type_username', { name: username }) }}</span>
        <input v-model="confirmText" class="input-field" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60">
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('account_delete.password') }}</span>
        <PasswordInput v-model="password" autocomplete="current-password" />
        <span class="text-xs text-ink-subtle">{{ $t('account_delete.password_hint') }}</span>
      </label>
      <FormError :message="error" />
      <button type="submit" class="btn-danger self-start" :disabled="!matches">
        <AppIcon name="trash" class="h-4 w-4" />{{ $t('account_delete.button') }}
      </button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../application/stores/auth';
import { authRepository } from '../../infrastructure/api/AuthRepository';
import { useDialog } from '../../composables/useDialog';
import { httpStatus } from '../../utils/errors';

const { t } = useI18n();
const router = useRouter();
const authStore = useAuthStore();
const dialog = useDialog();

const open = ref(false);
const confirmText = ref('');
const password = ref('');
const error = ref('');
const username = computed(() => authStore.user?.username ?? '');
const matches = computed(() => !!username.value && confirmText.value.trim().toLowerCase() === username.value.toLowerCase());

// The server answers in English; say why in the reader's language.
function reason(err: unknown) {
  const status = httpStatus((err as { cause?: unknown })?.cause ?? err);
  const msg = String((err as Error)?.message ?? '');
  if (status === 409) return msg.includes('shop') ? t('account_delete.err_shop') : t('account_delete.err_staff');
  if (/password/i.test(msg)) return t('account_delete.err_password');
  if (/username/i.test(msg)) return t('account_delete.err_confirm');
  return msg || t('account_delete.err_generic');
}

async function submit() {
  error.value = '';
  const ok = await dialog.confirm({
    title: t('account_delete.confirm_title'),
    message: t('account_delete.confirm_body'),
    confirmLabel: t('account_delete.button'),
    tone: 'danger',
    onConfirm: async () => {
      try {
        await authRepository.deleteAccount(confirmText.value.trim(), password.value || undefined);
      } catch (err) {
        throw new Error(reason(err), { cause: err });
      }
    },
  });
  if (!ok) return;
  authStore.logout(false);
  await router.replace('/');
  void dialog.success(t('account_delete.done'));
}
</script>
