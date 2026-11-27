<template>
  <!-- "Continue with Facebook": shown only when NUXT_PUBLIC_FACEBOOK_APP_ID is set -->
  <div v-if="appId" class="flex flex-col gap-2">
    <button
      type="button"
      :class="compact
        ? 'w-10 h-10 rounded-full border border-[#dadce0] bg-white text-[#1877F2] hover:bg-surface-2 inline-flex items-center justify-center transition-colors disabled:opacity-60'
        : 'w-full h-10 px-4 rounded-md border border-[#1877F2] bg-[#1877F2] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#166FE5] transition-colors disabled:opacity-60'"
      :aria-label="label"
      :title="label"
      :disabled="busy"
      @click="loginWithFacebook"
    >
      <svg :class="['fill-current shrink-0', compact ? 'w-5 h-5' : 'w-4 h-4']" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
      <span v-if="!compact">{{ label }}</span>
    </button>
    <FormError v-if="!compact" :message="error" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ mode?: 'signin' | 'signup'; compact?: boolean }>();
const emit = defineEmits<{ token: [accessToken: string]; error: [message: string] }>();
const { t } = useI18n();
const appId = useRuntimeConfig().public.facebookAppId as string;
const busy = ref(false);
const error = ref('');
const label = computed(() => (props.mode === 'signup' ? t('auth.signup_facebook') : t('auth.continue_facebook')));
const failedText = () => (props.mode === 'signup' ? t('auth.facebook_signup_failed') : t('auth.facebook_failed'));

interface FacebookSdk {
  init: (opts: { appId: string; cookie: boolean; xfbml: boolean; version: string }) => void;
  login: (cb: (res: { authResponse?: { accessToken?: string } }) => void, opts: { scope: string }) => void;
}

const SCRIPT_SRC = 'https://connect.facebook.net/en_US/sdk.js';
let sdkPromise: Promise<FacebookSdk> | null = null;

function loadSdk(): Promise<FacebookSdk> {
  const win = window as unknown as { FB?: FacebookSdk; fbAsyncInit?: () => void };
  if (win.FB) {
    win.FB.init({ appId, cookie: true, xfbml: false, version: 'v20.0' });
    return Promise.resolve(win.FB);
  }
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      win.fbAsyncInit = () => {
        if (!win.FB) {
          reject(new Error('Facebook SDK unavailable'));
          return;
        }
        win.FB.init({ appId, cookie: true, xfbml: false, version: 'v20.0' });
        resolve(win.FB);
      };
      const el = document.createElement('script');
      el.src = SCRIPT_SRC;
      el.async = true;
      el.defer = true;
      el.onerror = () => reject(new Error('Failed to load Facebook SDK'));
      document.head.appendChild(el);
    });
  }
  return sdkPromise;
}

const loginWithFacebook = async () => {
  error.value = '';
  emit('error', '');
  busy.value = true;
  try {
    const fb = await loadSdk();
    fb.login((res) => {
      busy.value = false;
      const token = res.authResponse?.accessToken;
      if (token) {
        emit('token', token);
      } else {
        const msg = failedText();
        error.value = msg;
        emit('error', msg);
      }
    }, { scope: 'public_profile' });
  } catch {
    busy.value = false;
    const msg = failedText();
    error.value = msg;
    emit('error', msg);
  }
};
</script>
