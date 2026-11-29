<template>
  <ShopOnboardingForm v-if="creating" @back="creating = false" @created="onCreated" />

  <div v-else class="w-full">
    <!-- ==================== MOBILE / APP VIEW (< md) ==================== -->
    <div class="md:hidden w-full max-w-md mx-auto min-h-[75vh] flex flex-col">
      <!-- Top bar matching "ຮ້ານຂ້ອຍ" -->
      <div class="flex items-center justify-between px-4 h-12 border-b border-line bg-surface">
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
          <AppIcon name="plus" class="h-4 w-4" />{{ $t('my_shop.create_btn') }}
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
            <AppIcon name="store" class="h-3.5 w-3.5" />{{ $t('my_shop.manage_btn') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== DESKTOP WEB VIEW (md and up) ==================== -->
    <div class="hidden md:flex flex-col gap-6 max-w-5xl mx-auto py-4">
      <!-- Desktop Page Header -->
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-xl bg-primary-soft text-primary-ink flex items-center justify-center shrink-0">
            <AppIcon name="store" class="h-6 w-6" />
          </div>
          <div>
            <h1 class="text-xl font-extrabold text-ink">{{ $t('my_shop.title') }}</h1>
            <p class="text-xs text-ink-muted">{{ $t('my_shop.empty_desc', { brand }) }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2.5">
          <NuxtLink to="/" class="btn-secondary">
            <AppIcon name="back" class="h-4 w-4" />{{ $t('shop.back_home') }}
          </NuxtLink>
          <button type="button" class="btn-primary" @click="creating = true">
            <AppIcon name="plus" class="h-4 w-4" />{{ $t('my_shop.create_btn') }}
          </button>
        </div>
      </div>

      <!-- Pending approval banner -->
      <div v-if="pendingCreated" class="rounded-xl border border-warning-line bg-warning-soft p-4 text-sm text-warning flex items-start gap-3">
        <AppIcon name="alert" class="h-5 w-5 shrink-0 mt-0.5" />
        <div class="flex flex-col gap-1">
          <p class="font-bold">{{ $t('shop_approval.pending') }}</p>
          <p>{{ $t('shop_approval.pending_notice') }}</p>
        </div>
      </div>

      <!-- Desktop Empty State Card -->
      <div v-if="!authStore.shops.length" class="panel p-8 lg:p-10 flex flex-col items-center text-center gap-6">
        <div class="w-16 h-16 rounded-2xl bg-primary-soft text-primary-ink flex items-center justify-center shadow-xs">
          <AppIcon name="store" class="h-8 w-8" />
        </div>
        <div class="max-w-lg flex flex-col gap-2">
          <h2 class="text-lg font-extrabold text-ink">ເປີດຮ້ານຄ້າອອນລາຍຂອງທ່ານໃນ {{ brand }}</h2>
          <p class="text-sm text-ink-muted leading-relaxed">
            {{ $t('my_shop.empty_desc', { brand }) }}
          </p>
        </div>

        <!-- 3 Feature Highlights -->
        <div class="grid grid-cols-3 gap-4 w-full max-w-3xl text-left">
          <div class="rounded-xl border border-line bg-surface-2/50 p-4 flex flex-col gap-1.5">
            <div class="w-8 h-8 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center">
              <AppIcon name="box" class="h-4 w-4" />
            </div>
            <p class="text-sm font-bold text-ink">ຈັດການສິນຄ້າ & ສະຕັອກ</p>
            <p class="text-xs text-ink-muted leading-relaxed">ຮອງຮັບທັງການຂາຍໜ້າຮ້ານ (POS), ອໍເດີອອນລາຍ ແລະ ບັດສະຕັອກຄົບວົງຈອນ</p>
          </div>
          <div class="rounded-xl border border-line bg-surface-2/50 p-4 flex flex-col gap-1.5">
            <div class="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <AppIcon name="credit-card" class="h-4 w-4" />
            </div>
            <p class="text-sm font-bold text-ink">ຮອງຮັບ QR & ເກັບເງິນປາຍທາງ</p>
            <p class="text-xs text-ink-muted leading-relaxed">ກວດສະລິບໂອນເງິນໄວ ແລະ ເຊື່ອມຕໍ່ຂົນສົ່ງຊັ້ນນຳທົ່ວປະເທດ</p>
          </div>
          <div class="rounded-xl border border-line bg-surface-2/50 p-4 flex flex-col gap-1.5">
            <div class="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <AppIcon name="chart" class="h-4 w-4" />
            </div>
            <p class="text-sm font-bold text-ink">ລາຍງານຍອດຂາຍ Real-time</p>
            <p class="text-xs text-ink-muted leading-relaxed">ຕິດຕາມຍອດຂາຍ, ກຳໄລ-ຂາດທຶນ ແລະ ສິນຄ້າຂາຍດີໄດ້ທຸກມື້</p>
          </div>
        </div>

        <button
          type="button"
          class="btn-primary px-6 text-sm"
          @click="creating = true"
        >
          <AppIcon name="plus" class="h-4 w-4" />{{ $t('my_shop.create_btn') }}
        </button>
      </div>

      <!-- Desktop Existing Shops Grid -->
      <div v-else class="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="s in authStore.shops"
          :key="s.shopId"
          class="panel p-5 flex flex-col justify-between gap-4 hover:border-line-strong transition-all"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-12 h-12 rounded-full bg-surface-2 border border-line overflow-hidden flex items-center justify-center shrink-0">
              <img v-if="s.logoUrl" :src="resolveUrl(s.logoUrl) || undefined" alt="" class="w-full h-full object-cover" >
              <span v-else class="text-base font-bold text-primary">{{ s.name.slice(0, 1).toUpperCase() }}</span>
            </div>
            <div class="min-w-0">
              <p class="text-base font-bold text-ink truncate">{{ s.name }}</p>
              <p class="text-xs font-mono text-ink-muted truncate">/shop/{{ s.slug }}</p>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <NuxtLink :to="`/shop/${s.slug}`" class="btn-ghost text-xs">
              <AppIcon name="globe" class="h-3.5 w-3.5" />{{ $t('common.view_storefront') }}
            </NuxtLink>
            <button
              type="button"
              class="btn-primary text-xs"
              @click="goToShop(s.shopId)"
            >
              <AppIcon name="store" class="h-3.5 w-3.5" />{{ $t('my_shop.manage_btn') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Shops waiting for approval: the owner sends their identity check (KYC) here -->
    <div v-if="pendingShops.length" class="w-full max-w-5xl mx-auto px-4 md:px-0 py-4 flex flex-col gap-4">
      <div v-for="s in pendingShops" :key="s.shopId" class="flex flex-col gap-2">
        <p class="text-sm font-semibold">{{ s.name }} <span class="badge-warning ml-1">{{ $t('shop_approval.pending') }}</span></p>
        <KycForm :shop-id="s.shopId" @sent="loadPending" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useAuthStore } from '../application/stores/auth';
import { useShop } from '../composables/useShop';
import { useMediaUrl } from '../composables/useMediaUrl';
import ShopOnboardingForm from '../components/shop/ShopOnboardingForm.vue';
import KycForm from '../components/shop/KycForm.vue';
import { trustRepository, type PendingShop } from '../infrastructure/api/TrustRepository';

const authStore = useAuthStore();
const { name: brand } = useShop();
const resolveUrl = useMediaUrl();
const creating = useState('sell-creating', () => false);
const pendingCreated = ref(false);
onBeforeUnmount(() => { creating.value = false; });

// Shops this user opened that wait for the platform: each needs the owner identity check.
const pendingShops = ref<PendingShop[]>([]);
const loadPending = async () => {
  if (!authStore.isAuthenticated) return;
  pendingShops.value = await trustRepository.getPendingShops().catch(() => []);
};
onMounted(loadPending);

const onCreated = () => {
  creating.value = false;
  pendingCreated.value = true;
  void loadPending();
};

const goToShop = (shopId: number) => {
  authStore.setActiveShop(shopId);
  void navigateTo('/admin');
};
</script>
