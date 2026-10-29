<template>
  <div class="max-w-sm mx-auto py-6">
    <form class="panel p-6 flex flex-col gap-4" @submit.prevent="submit">
      <div class="text-center">
        <span class="w-12 h-12 mx-auto rounded bg-primary text-white flex items-center justify-center mb-3">
          <AppIcon name="user" class="h-6 w-6" />
        </span>
        <h1 class="text-xl font-bold">{{ $t('auth.login_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.login_subtitle') }}</p>
      </div>

      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('auth.username') }}</span>
        <input v-model.trim="username" class="input-field" required autocomplete="username" autofocus >
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ $t('auth.password') }}</span>
        <input v-model="password" type="password" class="input-field" required autocomplete="current-password" >
      </label>

      <p v-if="authStore.error" role="alert" class="rounded border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">{{ authStore.error }}</p>

      <button type="submit" class="btn-primary w-full min-h-11" :disabled="authStore.loading">
        {{ authStore.loading ? $t('common.loading') : $t('auth.login') }}
      </button>
      <p class="text-sm text-center text-ink-muted">
        {{ $t('auth.no_account') }}
        <NuxtLink :to="{ path: '/register', query: route.query }" class="text-primary-ink font-semibold">{{ $t('auth.register') }}</NuxtLink>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore, homeFor } from '../application/stores/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
authStore.error = null;

const username = ref('');
const password = ref('');

// Only same-site paths, never a full URL from the query string.
const safeRedirect = (value: unknown) => (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : null);

const submit = async () => {
  try {
    const user = await authStore.login(username.value, password.value);
    const wanted = safeRedirect(route.query.redirect);
    const isStaff = user.role !== 'customer';
    // A customer goes back where they were; staff go to their back office page unless they asked for one.
    await router.push(wanted && (isStaff ? wanted.startsWith('/admin') : !wanted.startsWith('/admin')) ? wanted : homeFor(user.role));
  } catch {
    // authStore.error carries the message
  }
};
</script>
