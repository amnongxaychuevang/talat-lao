<template>
  <div class="max-w-2xl mx-auto flex flex-col gap-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('shop.my_profile')" :subtitle="authStore.user?.username" />

    <LoadingSpinner v-if="!ready" />
    <form v-else class="panel p-5 flex flex-col gap-4" @submit.prevent="save">
      <div class="grid gap-3 sm:grid-cols-2">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
          <input v-model.trim="form.fullName" class="input-field" maxlength="150" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
          <input v-model.trim="form.phone" class="input-field tnum" required inputmode="tel" minlength="9" maxlength="20" >
        </label>
      </div>
      <AddressFields :model-value="address" />
      <p v-if="error" role="alert" class="text-sm text-danger">{{ error }}</p>
      <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
    </form>

    <ChangePasswordForm />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AddressFields from '../../components/shop/AddressFields.vue';
import { addressFromProfile, addressToProfile, emptyAddress } from '../../domain/models/Address';
import ChangePasswordForm from '../../components/ChangePasswordForm.vue';
import { useAuthStore } from '../../application/stores/auth';
import { authRepository } from '../../infrastructure/api/AuthRepository';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const form = reactive({ fullName: '', phone: '' });
const address = reactive(emptyAddress());
const ready = ref(false);
const saving = ref(false);
const error = ref('');

onMounted(async () => {
  try {
    const me = await authRepository.getMe();
    Object.assign(form, { fullName: me.fullName ?? '', phone: me.phone ?? '' });
    Object.assign(address, addressFromProfile(me));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    ready.value = true;
  }
});

const save = async () => {
  saving.value = true;
  error.value = '';
  try {
    authStore.user = {
      ...authStore.user!,
      ...(await authRepository.updateMe({
        fullName: form.fullName, phone: form.phone, ...addressToProfile(address),
      })),
    };
    void dialog.success(t('common.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};
</script>
