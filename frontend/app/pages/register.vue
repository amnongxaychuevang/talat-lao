<template>
  <AuthShell>
    <!-- An existing account with two-step sign-in (via Google / Facebook): the code comes next -->
    <TwoFactorStep v-if="authStore.twoFactor" @done="goOn()" />
    <form v-else class="w-full max-w-sm mx-auto flex flex-col gap-4" @submit.prevent="submit">
      <div class="text-center">
        <h1 class="text-xl font-bold">{{ $t('auth.register_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.register_subtitle') }}</p>
      </div>

      <div class="flex flex-col gap-3">
        <label class="flex flex-col gap-1.5 min-w-0">
          <span class="text-sm font-semibold">{{ $t('auth.identifier_label') }}</span>
          <input
            v-model.trim="identifier"
            class="input-field min-w-0"
            required
            minlength="3"
            maxlength="255"
            autocomplete="username"
            autofocus
            :placeholder="$t('auth.identifier_placeholder')"
          >
        </label>
        <label class="flex flex-col gap-1.5 min-w-0">
          <span class="text-sm font-semibold">{{ $t('auth.password') }}</span>
          <PasswordInput
            v-model="password"
            required
            minlength="6"
            maxlength="100"
            autocomplete="new-password"
            :placeholder="$t('auth.password_placeholder')"
          />
          <span class="text-xs text-ink-subtle">{{ $t('auth.password_rule') }}</span>
        </label>
      </div>

      <FormError :message="authStore.error" />

      <button type="submit" class="btn-primary w-full" :disabled="authStore.loading">
        <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6" />
        </svg>
        <span>{{ authStore.loading ? $t('common.saving') : $t('auth.register') }}</span>
      </button>

      <p class="text-xs text-center text-ink-subtle leading-relaxed">
        {{ $t('auth.terms_prefix') }}
        <NuxtLink to="/info/terms" class="text-primary-ink hover:underline">{{ $t('auth.terms_link') }}</NuxtLink>
        {{ $t('auth.terms_and') }}
        <NuxtLink to="/info/privacy" class="text-primary-ink hover:underline">{{ $t('auth.privacy_link') }}</NuxtLink>
      </p>

      <!-- Social sign-up row -->
      <div v-if="hasSocial" class="flex flex-col gap-3">
        <div class="flex items-center gap-3 text-xs text-ink-subtle" aria-hidden="true">
          <span class="flex-1 border-t border-line" />{{ $t('auth.or') }}<span class="flex-1 border-t border-line" />
        </div>
        <div class="flex items-center justify-center gap-4">
          <GoogleSignInButton mode="signup" compact @credential="google" @error="socialError = $event" />
          <FacebookSignInButton mode="signup" compact @token="facebook" @error="socialError = $event" />
        </div>
        <FormError :message="socialError" />
      </div>

      <p class="text-sm text-center text-ink-muted">
        {{ $t('auth.have_account') }}
        <NuxtLink :to="{ path: '/login', query: route.query }" class="text-primary-ink font-semibold hover:underline">{{ $t('auth.login') }}</NuxtLink>
      </p>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PasswordInput from '../components/PasswordInput.vue';
import GoogleSignInButton from '../components/GoogleSignInButton.vue';
import FacebookSignInButton from '../components/FacebookSignInButton.vue';
import AuthShell from '../components/shop/AuthShell.vue';
import TwoFactorStep from '../components/TwoFactorStep.vue';
import { useAuthStore } from '../application/stores/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
authStore.error = null;
const pubConfig = useRuntimeConfig().public;
const hasSocial = !!(pubConfig.googleClientId || pubConfig.facebookAppId);
const socialError = ref('');

const identifier = ref('');
const password = ref('');

// Back where they came from (never the back office), else the shop.
const goOn = async () => {
  const redirect = route.query.redirect;
  await router.push(typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/admin') ? redirect : '/');
};

const submit = async () => {
  try {
    await authStore.register({ identifier: identifier.value, password: password.value });
    await goOn();
  } catch {
    // authStore.error carries the message
  }
};

// Continue with Google / Facebook: the account is made from the social profile; phone and address come at checkout.
const google = async (credential: string) => {
  socialError.value = '';
  try {
    if (await authStore.googleSignIn(credential)) await goOn();
  } catch {
    // authStore.error carries the message
  }
};
const facebook = async (accessToken: string) => {
  socialError.value = '';
  try {
    if (await authStore.facebookSignIn(accessToken)) await goOn();
  } catch {
    // authStore.error carries the message
  }
};
</script>
