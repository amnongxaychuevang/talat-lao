<template>
  <AuthShell>
    <!-- The account has two-step sign-in: the code from the app comes next -->
    <TwoFactorStep v-if="authStore.twoFactor" @done="goOn" />
    <form v-else class="w-full max-w-sm mx-auto flex flex-col gap-4" @submit.prevent="submit">
      <div class="text-center">
        <h1 class="text-xl font-bold">{{ $t('auth.login_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.login_subtitle') }}</p>
      </div>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('auth.identifier_label') }}</span>
        <input v-model.trim="username" class="input-field" required autocomplete="username" autofocus :placeholder="$t('auth.identifier_placeholder')" >
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('auth.password') }}</span>
        <PasswordInput v-model="password" required autocomplete="current-password" :placeholder="$t('auth.password_placeholder')" />
      </label>
      <!-- Remember me + Forgot password row -->
      <div class="flex items-center justify-between gap-2 -mt-1 text-sm">
        <label class="inline-flex items-center gap-2 text-ink-muted cursor-pointer select-none">
          <input v-model="rememberMe" type="checkbox" class="rounded border-line-strong text-primary focus:ring-primary/30" >
          <span>{{ $t('auth.remember_me') }}</span>
        </label>
        <!-- Self-service email reset (with WhatsApp fallback inside /forgot-password) -->
        <NuxtLink to="/forgot-password" class="font-semibold text-primary-ink hover:underline">{{ $t('auth.forgot') }}</NuxtLink>
      </div>

      <FormError :message="authStore.error" />

      <button type="submit" class="btn-primary w-full" :disabled="authStore.loading">
        <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
        </svg>
        <span>{{ authStore.loading ? $t('common.loading') : $t('auth.login') }}</span>
      </button>

      <!-- Social sign-in row -->
      <div v-if="hasSocial" class="flex flex-col gap-3">
        <div class="flex items-center gap-3 text-xs text-ink-subtle" aria-hidden="true">
          <span class="flex-1 border-t border-line" />{{ $t('auth.or') }}<span class="flex-1 border-t border-line" />
        </div>
        <div class="flex items-center justify-center gap-4">
          <GoogleSignInButton mode="signin" compact @credential="google" @error="socialError = $event" />
          <FacebookSignInButton mode="signin" compact @token="facebook" @error="socialError = $event" />
        </div>
        <FormError :message="socialError" />
      </div>

      <p class="text-sm text-center text-ink-muted">
        {{ $t('auth.no_account') }}
        <NuxtLink :to="{ path: '/register', query: route.query }" class="text-primary-ink font-semibold hover:underline">{{ $t('auth.register') }}</NuxtLink>
      </p>

      <!-- Came here from checkout: a quiet way back to ordering as a guest -->
      <NuxtLink v-if="fromCheckout" to="/checkout" class="self-center inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-primary-ink">
        <AppIcon name="back" class="h-4 w-4" />{{ $t('auth.guest_checkout') }}
      </NuxtLink>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore, homeFor } from '../application/stores/auth';
import AuthShell from '../components/shop/AuthShell.vue';
import PasswordInput from '../components/PasswordInput.vue';
import GoogleSignInButton from '../components/GoogleSignInButton.vue';
import FacebookSignInButton from '../components/FacebookSignInButton.vue';
import TwoFactorStep from '../components/TwoFactorStep.vue';
import type { SessionUser } from '../domain/models/User';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
// Sent here by the checkout page's "sign in" link (redirect=/checkout).
const fromCheckout = computed(() => route.query.redirect === '/checkout');
authStore.error = null;
authStore.twoFactor = null;
const pubConfig = useRuntimeConfig().public;
const hasSocial = !!(pubConfig.googleClientId || pubConfig.facebookAppId);

const username = ref('');
const password = ref('');
const rememberMe = ref(false);
const socialError = ref('');

onMounted(() => {
  const savedUser = localStorage.getItem('remembered_username');
  if (savedUser) {
    username.value = savedUser;
    rememberMe.value = true;
  }
});

// Only same-site paths, never a full URL from the query string.
const safeRedirect = (value: unknown) => (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : null);

// Where to go after signing in: back where they were (customers) or their back office page (staff).
const goOn = async (user: SessionUser) => {
  const wanted = safeRedirect(route.query.redirect);
  const isStaff = user.role !== 'customer';
  await router.push(wanted && (isStaff ? wanted.startsWith('/admin') : !wanted.startsWith('/admin')) ? wanted : homeFor(user.role));
};

// Continue with Google (customers): signs in, or creates the account the first time.
const google = async (credential: string) => {
  socialError.value = '';
  try {
    const user = await authStore.googleSignIn(credential);
    if (user) await goOn(user);
  } catch {
    // authStore.error carries the message
  }
};
const facebook = async (accessToken: string) => {
  socialError.value = '';
  try {
    const user = await authStore.facebookSignIn(accessToken);
    if (user) await goOn(user);
  } catch {
    // authStore.error carries the message
  }
};

const submit = async () => {
  try {
    const user = await authStore.login(username.value, password.value, rememberMe.value);
    if (rememberMe.value) localStorage.setItem('remembered_username', username.value.trim());
    else localStorage.removeItem('remembered_username');
    // null: two-step sign-in, the code step shows instead of the form.
    if (user) await goOn(user);
  } catch {
    // authStore.error carries the message
  }
};
</script>
