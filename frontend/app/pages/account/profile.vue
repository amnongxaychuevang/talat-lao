<template>
  <div class="w-full max-w-2xl mx-auto flex flex-col gap-4 pb-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-2 hidden md:inline-flex">
      <AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}
    </NuxtLink>

    <!-- User header card -->
    <section class="panel p-4 flex items-center gap-3.5">
      <span class="w-12 h-12 rounded-full bg-primary-soft text-primary-ink font-bold text-lg flex items-center justify-center shrink-0">
        {{ initial }}
      </span>
      <div class="min-w-0 flex-1">
        <h1 class="text-base font-bold text-ink truncate">{{ authStore.user?.fullName || authStore.user?.username || $t('shop.my_profile') }}</h1>
        <p class="text-xs text-ink-muted truncate mt-0.5">
          {{ authStore.user?.phone || authStore.user?.username }}
        </p>
      </div>
    </section>

    <!-- Main account menu -->
    <nav class="panel divide-y divide-line overflow-hidden" :aria-label="$t('shop.my_profile')">
      <NuxtLink to="/account/orders" class="menu-row">
        <span class="menu-icon"><AppIcon name="receipt" class="h-4 w-4" /></span>
        <span class="flex-1 text-sm font-medium text-ink">{{ $t('shop.my_orders') }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <NuxtLink to="/track" class="menu-row">
        <span class="menu-icon"><AppIcon name="truck" class="h-4 w-4" /></span>
        <span class="flex-1 text-sm font-medium text-ink">{{ $t('shop.track_order') }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <NuxtLink to="/account/points" class="menu-row">
        <span class="menu-icon"><AppIcon name="star" class="h-4 w-4" /></span>
        <span class="flex-1 text-sm font-medium text-ink">{{ $t('points.title') }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <NuxtLink to="/account/wishlist" class="menu-row">
        <span class="menu-icon"><AppIcon name="heart" class="h-4 w-4" /></span>
        <span class="flex-1 text-sm font-medium text-ink">{{ $t('wishlist.title') }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <NuxtLink to="/chat" class="menu-row">
        <span class="menu-icon"><AppIcon name="chat" class="h-4 w-4" /></span>
        <span class="flex-1 text-sm font-medium text-ink">{{ $t('profile_menu.chat') }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <!-- Collapsible Profile & Address -->
      <div>
        <button type="button" class="menu-row w-full text-left" @click="openSection = openSection === 'address' ? null : 'address'">
          <span class="menu-icon"><AppIcon name="user" class="h-4 w-4" /></span>
          <span class="flex-1 text-sm font-medium text-ink">{{ $t('profile_menu.personal_address') }}</span>
          <svg
            :class="['w-4 h-4 text-ink-subtle shrink-0 transition-transform', openSection === 'address' && 'rotate-90']"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          ><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
        <div v-if="openSection === 'address'" class="px-4 pb-4 pt-2 border-t border-line bg-surface-2/40 flex flex-col gap-4">
          <LoadingSpinner v-if="!ready" />
          <form v-else class="flex flex-col gap-4" @submit.prevent="save">
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">{{ $t('auth.full_name') }}</span>
                <input v-model.trim="form.fullName" class="input-field" maxlength="150" >
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
                <PhoneInput v-model="form.phone" required />
              </label>
            </div>
            <AddressFields :model-value="address" />
            <FormError :message="error" />
            <button type="submit" class="btn-primary self-start" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
          </form>
          <AddressBook v-if="ready" />
        </div>
      </div>

      <!-- Collapsible Change Password -->
      <div>
        <button type="button" class="menu-row w-full text-left" @click="openSection = openSection === 'password' ? null : 'password'">
          <span class="menu-icon"><AppIcon name="lock" class="h-4 w-4" /></span>
          <span class="flex-1 text-sm font-medium text-ink">{{ $t('profile_menu.security') }}</span>
          <svg
            :class="['w-4 h-4 text-ink-subtle shrink-0 transition-transform', openSection === 'password' && 'rotate-90']"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          ><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
        <div v-if="openSection === 'password'" class="p-4 border-t border-line bg-surface-2/40">
          <ChangePasswordForm />
        </div>
      </div>
    </nav>

    <!-- Preferences & Info Pages -->
    <section class="panel divide-y divide-line overflow-hidden">
      <div class="px-4 py-3 flex items-center justify-between gap-3">
        <span class="text-sm font-medium text-ink">{{ $t('profile_menu.preferences') }}</span>
        <div class="flex items-center gap-2">
          <LangSwitch />
          <ThemeSwitch />
        </div>
      </div>

      <NuxtLink v-for="p in pageLinks" :key="p.slug" :to="`/info/${p.slug}`" class="menu-row">
        <span class="flex-1 text-sm font-medium text-ink">{{ pick(p.title, p.titleEn) }}</span>
        <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>
    </section>

    <!-- Notification setting -->
    <PushOptIn />

    <!-- Vendor / Seller Center card -->
    <section class="panel p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 class="font-bold text-ink">{{ $t('bottomNav.my_shop') }}</h2>
        <p class="text-xs text-ink-muted mt-0.5">
          <template v-if="locale === 'en'">
            {{ authStore.shops.length ? `You are a member of ${authStore.shops.length} shop(s)` : 'Open a shop on the marketplace to start selling' }}
          </template>
          <template v-else>
            {{ authStore.shops.length ? `ທ່ານເປັນສະມາຊິກ ${authStore.shops.length} ຮ້ານ` : 'ເປີດຮ້ານຄ້າເທິງແພລດຟອມເພື່ອເລີ່ມຂາຍສິນຄ້າ' }}
          </template>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink v-if="authStore.shops.length" to="/admin" class="btn-primary text-sm">
          {{ $t('my_shop.manage_btn') }} →
        </NuxtLink>
        <NuxtLink to="/sell" class="btn-secondary text-sm">
          {{ $t('my_shop.add_shop') }}
        </NuxtLink>
      </div>
    </section>

    <!-- Two-step sign-in, signed-in devices, sign-in history -->
    <SecurityPanel />

    <!-- Logout safely at the bottom -->
    <button type="button" class="btn-secondary w-full text-danger hover:bg-danger-soft" @click="logout">
      <AppIcon name="logout" class="h-4 w-4" />{{ $t('nav.logout') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AddressFields from '../../components/shop/AddressFields.vue';
import { addressFromProfile, addressToProfile, emptyAddress } from '../../domain/models/Address';
import ChangePasswordForm from '../../components/ChangePasswordForm.vue';
import AddressBook from '../../components/shop/AddressBook.vue';
import PushOptIn from '../../components/shop/PushOptIn.vue';
import { useAuthStore } from '../../application/stores/auth';
import { authRepository } from '../../infrastructure/api/AuthRepository';
import { useInfoPageLinks } from '../../composables/useShop';
import { useLocalized } from '../../composables/useLocalized';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

const { t, locale } = useI18n();
const router = useRouter();
const dialog = useDialog();
const authStore = useAuthStore();
const pageLinks = useInfoPageLinks();
const { pick } = useLocalized();

const initial = computed(() => (authStore.user?.fullName || authStore.user?.username || '?').charAt(0).toUpperCase());
const openSection = ref<null | 'address' | 'password'>(null);

const logout = () => {
  authStore.logout();
  void router.push('/');
};
const form = reactive({ fullName: '', phone: '' });
const address = reactive(emptyAddress());
const ready = ref(false);
const saving = ref(false);
const error = ref('');

onMounted(async () => {
  try {
    const { user: me } = await authRepository.getMe();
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

<style scoped lang="postcss">
.menu-row {
  @apply flex items-center gap-3 px-4 py-3 hover:bg-surface-2 transition-colors;
}
.menu-icon {
  @apply w-8 h-8 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center shrink-0;
}
</style>
