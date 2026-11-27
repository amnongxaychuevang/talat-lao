<template>
  <ShopOnboardingForm v-if="creating" @back="creating = false" @created="onCreated" />

  <div v-else class="w-full max-w-md mx-auto min-h-[75vh] flex flex-col">
    <!-- Top bar matching "ຮ້ານຂ້ອຍ" -->
    <div class="flex items-center justify-between px-4 h-12 border-b border-line bg-white">
      <NuxtLink to="/" class="p-1.5 -ml-1.5 text-primary hover:opacity-80" :aria-label="$t('my_shop.cancel')">
        <AppIcon name="close" class="h-5 w-5" />
      </NuxtLink>
      <h1 class="text-base font-bold text-ink">{{ $t('my_shop.title') }}</h1>
      <button type="button" class="text-xs font-semibold text-primary hover:underline" @click="creating = true">
        {{ $t('my_shop.add_shop') }}
      </button>
    </div>

    <div v-if="pendingCreated" class="m-4 rounded-lg border border-warning-line bg-warning-soft p-4 text-sm text-warning flex flex-col gap-2">
      <p class="font-bold">{{ $t('shop_approval.pending') }}</p>
      <p>{{ $t('shop_approval.pending_notice') }}</p>
    </div>

    <!-- Empty state -->
    <div v-if="!authStore.shops.length" class="flex-1 flex flex-col items-center justify-center px-8 text-center gap-4">
      <p class="text-sm text-ink leading-relaxed">
        {{ $t('my_shop.empty_desc', { brand }) }}
      </p>
      <button
        type="button"
        class="btn-primary px-6"
        @click="creating = true"
      >
        {{ $t('my_shop.create_btn') }}
      </button>
    </div>

    <!-- Existing shops list -->
    <div v-else class="p-4 flex flex-col gap-3">
      <div
        v-for="s in authStore.shops"
        :key="s.shopId"
        class="panel flex items-center justify-between gap-3 p-3.5"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-11 h-11 rounded-full bg-surface-2 border border-line overflow-hidden flex items-center justify-center shrink-0">
            <img v-if="s.logoUrl" :src="resolveUrl(s.logoUrl) || undefined" alt="" class="w-full h-full object-cover" >
            <span v-else class="text-sm font-bold text-primary">{{ s.name.slice(0, 1).toUpperCase() }}</span>
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold text-ink truncate">{{ s.name }}</p>
            <p class="text-xs text-ink-muted truncate">/shop/{{ s.slug }}</p>
          </div>
        </div>
        <button
          type="button"
          class="btn-secondary text-xs shrink-0"
          @click="goToShop(s.shopId)"
        >
          {{ $t('my_shop.manage_btn') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useAuthStore } from '../application/stores/auth';
import { useShop } from '../composables/useShop';
import { useMediaUrl } from '../composables/useMediaUrl';
import ShopOnboardingForm from '../components/shop/ShopOnboardingForm.vue';

const authStore = useAuthStore();
const { name: brand } = useShop();
const resolveUrl = useMediaUrl();
const creating = useState('sell-creating', () => false);
const pendingCreated = ref(false);
onBeforeUnmount(() => { creating.value = false; });

const onCreated = () => {
  creating.value = false;
  pendingCreated.value = true;
};

const goToShop = (shopId: number) => {
  authStore.setActiveShop(shopId);
  void navigateTo('/admin');
};
</script>
