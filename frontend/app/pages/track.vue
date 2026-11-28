<template>
  <div :class="['w-full mx-auto flex flex-col gap-3.5 sm:gap-5', showing ? 'max-w-2xl' : 'max-w-lg my-auto py-4 sm:py-8']">
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="placedModalOpen"
          class="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-ink/40"
          @click="placedModalOpen = false"
        >
          <div class="panel-float max-w-xs w-full p-5 text-center flex flex-col items-center gap-2.5" @click.stop>
            <span class="w-11 h-11 rounded-full bg-success-soft text-success flex items-center justify-center">
              <AppIcon name="check" class="h-6 w-6" />
            </span>
            <p class="text-sm font-semibold text-ink leading-relaxed">{{ $t('track.placed') }}</p>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Nothing found yet: a clean tracking card with step preview -->
    <form v-if="!showing" class="panel overflow-hidden flex flex-col" @submit.prevent="find">
      <!-- Top banner strip inside the card -->
      <div class="bg-gradient-to-br from-primary-soft via-surface to-surface px-5 pt-6 pb-5 border-b border-line text-center flex flex-col items-center">
        <span class="w-12 h-12 mb-2.5 rounded-2xl bg-primary text-white shadow-sm flex items-center justify-center">
          <AppIcon name="truck" class="h-6 w-6" />
        </span>
        <h1 class="text-xl font-bold text-ink">{{ $t('shop.track_order') }}</h1>
        <p class="text-sm text-ink-muted mt-0.5">{{ $t('track.subtitle') }}</p>

        <!-- Visual 4-step delivery flow preview -->
        <div class="mt-4 w-full max-w-sm grid grid-cols-4 gap-1 text-[11px] text-ink-muted">
          <div class="flex flex-col items-center gap-1">
            <span class="w-7 h-7 rounded-full bg-surface border border-line flex items-center justify-center text-primary-ink">
              <AppIcon name="receipt" class="h-3.5 w-3.5" />
            </span>
            <span class="truncate">{{ $t('track.step_ordered') }}</span>
          </div>
          <div class="flex flex-col items-center gap-1">
            <span class="w-7 h-7 rounded-full bg-surface border border-line flex items-center justify-center text-primary-ink">
              <AppIcon name="check" class="h-3.5 w-3.5" />
            </span>
            <span class="truncate">{{ $t('track.step_confirmed') }}</span>
          </div>
          <div class="flex flex-col items-center gap-1">
            <span class="w-7 h-7 rounded-full bg-surface border border-line flex items-center justify-center text-primary-ink">
              <AppIcon name="box" class="h-3.5 w-3.5" />
            </span>
            <span class="truncate">{{ $t('track.step_packing') }}</span>
          </div>
          <div class="flex flex-col items-center gap-1">
            <span class="w-7 h-7 rounded-full bg-surface border border-line flex items-center justify-center text-primary-ink">
              <AppIcon name="truck" class="h-3.5 w-3.5" />
            </span>
            <span class="truncate">{{ $t('track.step_delivering') }}</span>
          </div>
        </div>
      </div>

      <div class="p-5 sm:p-6 flex flex-col gap-4">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.order_no') }}</span>
          <input v-model.trim="orderNo" class="input-field font-mono uppercase placeholder:normal-case" required maxlength="40" autocomplete="off" :placeholder="$t('track.order_placeholder')" >
          <span class="text-xs text-ink-subtle">{{ $t('track.order_hint') }}</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
          <PhoneInput v-model="phone" required />
        </label>
        <button type="submit" class="btn-primary w-full" :disabled="loading">
          <AppIcon name="search" class="h-4 w-4" />{{ loading ? $t('common.loading') : $t('track.find') }}
        </button>
        <ErrorState v-if="error" :message="error" />

        <!-- Signed-in customers see every bill without typing; guests are told they could (hidden for admin/staff so no empty border box shows) -->
        <p v-if="isCustomer || !authStore.isAuthenticated" class="text-sm text-center text-ink-muted border-t border-line pt-3.5">
          <template v-if="isCustomer">
            {{ $t('track.signed_in_hint') }}
            <NuxtLink to="/account/orders" class="text-primary-ink font-semibold hover:underline">{{ $t('shop.my_orders') }}</NuxtLink>
          </template>
          <template v-else>
            {{ $t('track.login_hint') }}
            <NuxtLink :to="{ path: '/login', query: { redirect: '/account/orders' } }" class="text-primary-ink font-semibold hover:underline">{{ $t('auth.login') }}</NuxtLink>
          </template>
        </p>
      </div>
    </form>

    <form v-else class="panel p-3 sm:p-4 grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-[1fr_1fr_auto] items-end" @submit.prevent="find">
      <label class="flex flex-col gap-1.5 min-w-0">
        <span class="text-xs sm:text-sm font-semibold">{{ $t('order.order_no') }}</span>
        <input v-model.trim="orderNo" class="input-field font-mono uppercase min-w-0 text-xs sm:text-sm" required maxlength="40" autocomplete="off" >
      </label>
      <label class="flex flex-col gap-1.5 min-w-0">
        <span class="text-xs sm:text-sm font-semibold">{{ $t('checkout.phone') }}</span>
        <PhoneInput v-model="phone" required input-class="text-xs sm:text-sm" />
      </label>
      <button type="submit" class="btn-primary col-span-2 sm:col-span-1" :disabled="loading"><AppIcon name="search" class="h-4 w-4" />{{ $t('track.find') }}</button>
    </form>

    <LoadingSpinner v-if="loading && showing" padding="py-8" />
    <ErrorState v-else-if="error && showing" class="panel" :message="error" />
    <template v-else-if="order">
      <div v-if="allOrderNos.length > 1" class="panel p-3 sm:p-4 flex flex-col gap-2">
        <p class="text-xs sm:text-sm font-semibold text-ink">{{ $t('track.split_orders', { count: allOrderNos.length }) }}</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="no in allOrderNos"
            :key="no"
            type="button"
            :class="['px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors', order.orderNo === no ? 'bg-primary text-white border-primary' : 'bg-surface-2 text-ink border-line hover:border-primary/40']"
            @click="switchOrder(no)"
          >
            {{ no }}
          </button>
        </div>
      </div>
      <PushOptIn v-if="found" :guest="found" hide-when-on />
      <CustomerOrderView :order="order" :upload="upload" :cancel="cancel" :update-delivery="updateDelivery" @updated="onOrderUpdated" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CustomerOrderView from '../components/shop/CustomerOrderView.vue';
import PushOptIn from '../components/shop/PushOptIn.vue';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import type { GuestOrderRef } from '../infrastructure/api/LiveRepository';
import { useLiveOrders } from '../composables/useLiveOrders';
import { useAuthStore } from '../application/stores/auth';
import type { Order } from '../domain/models/Order';
import { getErrorMessage } from '../utils/errors';

const route = useRoute();
const router = useRouter();
const orderNo = ref(String(route.query.orderNo ?? ''));
const phone = ref(String(route.query.phone ?? ''));
const extraRaw = computed(() => String(route.query.extra ?? '').trim());
const allOrderNos = computed(() => {
  const list = [orderNo.value, ...extraRaw.value.split(',').map((s) => s.trim()).filter(Boolean)];
  return [...new Set(list.filter(Boolean))];
});
const placed = computed(() => route.query.placed === '1');
const placedModalOpen = ref(false);
let placedTimer: ReturnType<typeof setTimeout> | null = null;
const order = ref<Order | null>(null);
const loading = ref(false);
const error = ref('');

// The bill on screen, as it was found (the boxes above may be edited meanwhile).
const found = ref<GuestOrderRef | null>(null);
// Once a bill has been shown, the page keeps the wide layout (also while searching again).
const shownOnce = ref(false);
const showing = computed(() => shownOnce.value || !!order.value);

const authStore = useAuthStore();
const isCustomer = computed(() => authStore.user?.role === 'customer');

const find = async () => {
  loading.value = true;
  error.value = '';
  order.value = null;
  found.value = null;
  // Order numbers are upper case (SO…); the box shows them so, store them so too.
  orderNo.value = orderNo.value.toUpperCase();
  try {
    order.value = await orderRepository.track(orderNo.value, phone.value);
    found.value = { orderNo: order.value.orderNo, phone: phone.value };
    shownOnce.value = true;
    router.replace({ query: { orderNo: orderNo.value, phone: phone.value, placed: route.query.placed, ...(extraRaw.value ? { extra: extraRaw.value } : {}) } });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const switchOrder = (no: string) => {
  orderNo.value = no;
  void find();
};

const upload = (file: File) => orderRepository.uploadGuestSlip(orderNo.value, phone.value, file);
const cancel = () => orderRepository.cancelGuestOrder(orderNo.value, phone.value);
const updateDelivery = (input: {
  courier: string;
  recipientName: string;
  contactPhone?: string;
  destinationBranch?: string;
  shippingAddress: string;
}) => orderRepository.updateGuestDelivery({ orderNo: orderNo.value, phone: phone.value, ...input });

const onOrderUpdated = (updated: Order) => {
  order.value = updated;
  if (updated.contactPhone && updated.contactPhone !== phone.value) {
    phone.value = updated.contactPhone;
    found.value = { orderNo: updated.orderNo, phone: updated.contactPhone };
    void router.replace({
      query: {
        orderNo: updated.orderNo,
        phone: updated.contactPhone,
        ...(extraRaw.value ? { extra: extraRaw.value } : {}),
      },
    });
  }
};

onMounted(() => {
  if (orderNo.value && phone.value) void find();
});

watch(
  () => placed.value && !!order.value,
  (show) => {
    if (!show) return;
    placedModalOpen.value = true;
    if (placedTimer) clearTimeout(placedTimer);
    placedTimer = setTimeout(() => { placedModalOpen.value = false; }, 3500);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (placedTimer) clearTimeout(placedTimer);
});

// The shop moved this bill on: reload it in place, keeping what is shown if that fails.
useLiveOrders(async () => {
  if (!found.value) return;
  try {
    order.value = await orderRepository.track(found.value.orderNo, found.value.phone);
  } catch {
    // Offline for a moment: the next change or reconnect tries again.
  }
}, () => found.value);
</script>
