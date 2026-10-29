<template>
  <div class="max-w-2xl mx-auto flex flex-col gap-6">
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
import AddressFields, { type AddressModel } from '../../components/shop/AddressFields.vue';
import ChangePasswordForm from '../../components/ChangePasswordForm.vue';
import { useAuthStore } from '../../application/stores/auth';
import { authRepository } from '../../infrastructure/api/AuthRepository';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const form = reactive({ fullName: '', phone: '' });
const address = reactive<AddressModel>({ detail: '', province: '', district: '', subDistrict: '', zipcode: '' });
const ready = ref(false);
const saving = ref(false);
const error = ref('');

onMounted(async () => {
  try {
    const me = await authRepository.getMe();
    Object.assign(form, { fullName: me.fullName ?? '', phone: me.phone ?? '' });
    Object.assign(address, { detail: me.addressDetail ?? '', province: me.province ?? '', district: me.district ?? '', subDistrict: me.subDistrict ?? '', zipcode: me.zipcode ?? '' });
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
        fullName: form.fullName, phone: form.phone, addressDetail: address.detail,
        province: address.province, district: address.district, subDistrict: address.subDistrict, zipcode: address.zipcode,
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
