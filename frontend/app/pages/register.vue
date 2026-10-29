<template>
  <div class="max-w-xl mx-auto py-6">
    <form class="panel p-6 flex flex-col gap-4" @submit.prevent="submit">
      <div>
        <h1 class="text-xl font-bold">{{ $t('auth.register_title') }}</h1>
        <p class="text-sm text-ink-muted">{{ $t('auth.register_subtitle') }}</p>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.username') }}</span>
          <input v-model.trim="form.username" class="input-field" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_.\-]+" autocomplete="username" :title="$t('auth.username_rule')" >
          <span class="text-xs text-ink-subtle">{{ $t('auth.username_rule') }}</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.password') }}</span>
          <input v-model="form.password" type="password" class="input-field" required minlength="6" maxlength="100" autocomplete="new-password" >
          <span class="text-xs text-ink-subtle">{{ $t('auth.password_rule') }}</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
          <input v-model.trim="form.fullName" class="input-field" maxlength="150" autocomplete="name" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
          <input v-model.trim="form.phone" class="input-field tnum" required inputmode="tel" minlength="9" maxlength="20" autocomplete="tel" >
        </label>
      </div>

      <AddressFields :model-value="address" />

      <p v-if="authStore.error" role="alert" class="rounded border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">{{ authStore.error }}</p>

      <button type="submit" class="btn-primary w-full min-h-11" :disabled="authStore.loading">
        {{ authStore.loading ? $t('common.saving') : $t('auth.register') }}
      </button>
      <p class="text-sm text-center text-ink-muted">
        {{ $t('auth.have_account') }}
        <NuxtLink :to="{ path: '/login', query: route.query }" class="text-primary-ink font-semibold">{{ $t('auth.login') }}</NuxtLink>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AddressFields, { type AddressModel } from '../components/shop/AddressFields.vue';
import { useAuthStore } from '../application/stores/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
authStore.error = null;

const form = reactive({ username: '', password: '', fullName: '', phone: '' });
const address = reactive<AddressModel>({ detail: '', province: '', district: '', subDistrict: '', zipcode: '' });

const submit = async () => {
  try {
    await authStore.register({
      ...form,
      fullName: form.fullName || undefined,
      addressDetail: address.detail,
      province: address.province,
      district: address.district,
      subDistrict: address.subDistrict || undefined,
      zipcode: address.zipcode || undefined,
    });
    const redirect = route.query.redirect;
    await router.push(typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/admin') ? redirect : '/');
  } catch {
    // authStore.error carries the message
  }
};
</script>
