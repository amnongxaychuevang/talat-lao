<template>
  <div class="max-w-lg flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('password.change_title')" :subtitle="authStore.user?.username" />
    <ChangePasswordForm />
  </div>
</template>

<script setup lang="ts">
import ChangePasswordForm from '../../components/ChangePasswordForm.vue';
import { useAuthStore } from '../../application/stores/auth';

definePageMeta({ layout: 'admin' });

const authStore = useAuthStore();
</script>
