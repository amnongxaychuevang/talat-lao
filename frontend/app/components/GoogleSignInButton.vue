<template>
  <!-- "Continue with Google": shown only when NUXT_PUBLIC_GOOGLE_CLIENT_ID is set -->
  <div v-if="clientId" :class="['flex gap-3', !compact && mode === 'signup' ? 'flex-col-reverse' : 'flex-col']">
    <div v-if="!compact" class="flex items-center gap-3 text-xs text-ink-subtle" aria-hidden="true">
      <span class="flex-1 border-t border-line" />{{ mode === 'signup' ? $t('auth.or_form') : $t('auth.or') }}<span class="flex-1 border-t border-line" />
    </div>
    <div class="flex flex-col gap-2">
      <button
        type="button"
        :class="compact
          ? 'w-10 h-10 rounded-full border border-[#dadce0] bg-white hover:bg-surface-2 inline-flex items-center justify-center transition-colors disabled:opacity-60'
          : 'w-full h-10 px-4 rounded-md border border-[#dadce0] bg-white text-ink font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-2 transition-colors disabled:opacity-60'"
        :aria-label="label"
        :title="label"
        :disabled="busy"
        @click="loginWithGoogle"
      >
        <svg :class="['shrink-0', compact ? 'w-5 h-5' : 'w-4 h-4']" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
        </svg>
        <span v-if="!compact">{{ label }}</span>
      </button>
      <FormError v-if="!compact" :message="error" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ mode: 'signin' | 'signup'; compact?: boolean }>();
const emit = defineEmits<{ credential: [credential: string]; error: [message: string] }>();

const { t } = useI18n();
const clientId = useRuntimeConfig().public.googleClientId as string;
const busy = ref(false);
const error = ref('');
const label = computed(() => (props.mode === 'signup' ? t('auth.signup_google') : t('auth.continue_google')));
const failedText = () => (props.mode === 'signup' ? t('auth.google_signup_failed') : t('auth.google_failed'));

const loginWithGoogle = async () => {
  error.value = '';
  emit('error', '');
  busy.value = true;
  try {
    const google = await loadScript();
    const oauth2 = google.accounts?.oauth2;
    if (!oauth2) {
      throw new Error('Google OAuth2 unavailable');
    }
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (res) => {
        busy.value = false;
        if (res.access_token) {
          emit('credential', res.access_token);
        } else {
          const msg = failedText();
          error.value = msg;
          emit('error', msg);
        }
      },
      error_callback: () => {
        busy.value = false;
        const msg = failedText();
        error.value = msg;
        emit('error', msg);
      },
    });
    client.requestAccessToken();
  } catch {
    busy.value = false;
    const msg = failedText();
    error.value = msg;
    emit('error', msg);
  }
};
</script>

<script lang="ts">
interface GoogleOAuth2Api {
  accounts?: {
    oauth2?: {
      initTokenClient(options: {
        client_id: string;
        scope: string;
        callback: (res: { access_token?: string; error?: string }) => void;
        error_callback?: () => void;
      }): { requestAccessToken(): void };
    };
  };
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<GoogleOAuth2Api> | null = null;

const loadScript = (): Promise<GoogleOAuth2Api> => {
  const win = window as unknown as { google?: GoogleOAuth2Api };
  if (win.google?.accounts?.oauth2) return Promise.resolve(win.google);
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => {
      if (win.google?.accounts?.oauth2) resolve(win.google);
      else {
        scriptPromise = null;
        reject(new Error('Google sign-in could not load'));
      }
    };
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Google sign-in could not load'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
};
</script>
