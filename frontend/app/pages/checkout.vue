<template>
  <div class="flex flex-col gap-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('shop.continue_shopping') }}</NuxtLink>
    <PageHeader :title="$t('checkout.title')" :subtitle="$t('checkout.subtitle')" />

    <div v-if="!cart.items.length" class="panel py-16 text-center">
      <AppIcon name="cart" class="h-10 w-10 mx-auto text-ink-subtle mb-3" />
      <p class="font-medium mb-4">{{ $t('checkout.empty') }}</p>
      <NuxtLink to="/" class="btn-primary">{{ $t('shop.back_home') }}</NuxtLink>
    </div>

    <form v-else class="grid gap-6 lg:grid-cols-[1fr_22rem] items-start" @submit.prevent="placeOrder">
      <div class="flex flex-col gap-6 min-w-0">
        <!-- Cart -->
        <section class="panel overflow-hidden">
          <h2 class="px-5 py-3 border-b border-line font-bold">{{ $t('checkout.items', { count: cart.totalQty }) }}</h2>
          <ul>
            <li v-for="item in cart.items" :key="item.productId" class="flex items-center gap-3 px-5 py-3 border-b border-line last:border-b-0">
              <div class="w-14 h-14 rounded bg-surface-2 overflow-hidden shrink-0 flex items-center justify-center">
                <img v-if="media(item.imageUrl)" :src="media(item.imageUrl)!" :alt="item.name" class="w-full h-full object-cover" >
                <AppIcon v-else name="image" class="h-6 w-6 text-ink-subtle" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold truncate">{{ item.name }}</p>
                <p class="text-xs text-ink-subtle">{{ item.sku }} · {{ f.money(unitPriceFor(item.standardPrice, item.tiers, item.qty, item.promoPrice, item.memberDiscount)) }}</p>
                <p v-if="soldOut.has(item.productId)" class="text-xs font-semibold text-danger">{{ $t('checkout.unavailable') }}</p>
              </div>
              <input
                type="number"
                min="1"
                class="input-field w-20 text-center tnum"
                :value="item.qty"
                :aria-label="$t('shop.quantity')"
                @change="cart.updateQty(item.productId, Number(($event.target as HTMLInputElement).value))"
              >
              <p class="w-24 text-right font-semibold tnum">{{ f.money(cart.lineTotal(item)) }}</p>
              <button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('shop.remove')" @click="cart.remove(item.productId)">
                <AppIcon name="trash" class="h-4 w-4" />
              </button>
            </li>
          </ul>
        </section>

        <!-- Delivery -->
        <section class="panel p-5 flex flex-col gap-4">
          <h2 class="font-bold">{{ $t('checkout.delivery') }}</h2>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('checkout.recipient') }}</span>
              <input v-model.trim="form.recipientName" class="input-field" required maxlength="150" autocomplete="name" >
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
              <input v-model.trim="form.contactPhone" class="input-field tnum" required inputmode="tel" maxlength="20" autocomplete="tel" >
            </label>
          </div>

          <!-- A customer can send this one bill somewhere other than their saved address -->
          <div v-if="savedAddress" class="flex flex-col gap-2">
            <label class="flex items-start gap-2 text-sm">
              <input v-model="useSaved" type="radio" :value="true" class="mt-1" >
              <span><span class="font-semibold">{{ $t('checkout.use_saved') }}</span><br ><span class="text-ink-muted">{{ savedAddress }}</span></span>
            </label>
            <label class="flex items-center gap-2 text-sm">
              <input v-model="useSaved" type="radio" :value="false" >
              <span class="font-semibold">{{ $t('checkout.use_other') }}</span>
            </label>
          </div>
          <AddressFields v-if="!savedAddress || !useSaved" :model-value="address" />

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.note') }}</span>
            <textarea v-model.trim="form.note" rows="2" class="input-field" maxlength="1000" />
          </label>
        </section>
      </div>

      <!-- Summary -->
      <aside class="panel p-5 flex flex-col gap-4 lg:sticky lg:top-24">
        <fieldset class="flex flex-col gap-2">
          <legend class="text-sm font-semibold mb-1">{{ $t('checkout.courier') }}</legend>
          <label
            v-for="rate in couriers"
            :key="rate.courier"
            :class="['flex items-center justify-between gap-2 px-3 py-2 rounded border cursor-pointer', form.courier === rate.courier ? 'border-primary bg-primary-soft' : 'border-line-strong']"
          >
            <span class="flex items-center gap-2">
              <input v-model="form.courier" type="radio" :value="rate.courier" required >
              <span class="text-sm font-semibold">{{ rate.label }}</span>
            </span>
            <span class="text-sm tnum">{{ f.money(shippingFee(rate, cart.totalQty)) }}</span>
          </label>
          <p v-if="!couriers.length" class="text-sm text-danger">{{ $t('checkout.no_courier') }}</p>
        </fieldset>

        <!-- Coupon: the server works out what it takes off, and checks it again when ordering -->
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('coupon.label') }}</span>
          <div v-if="coupon" class="flex items-center justify-between gap-2 rounded border border-success-line bg-success-soft px-3 py-2 text-sm">
            <span class="font-semibold text-success">🎟️ {{ coupon.code }}</span>
            <button type="button" class="btn-ghost px-2 text-xs" @click="removeCoupon">{{ $t('shop.remove') }}</button>
          </div>
          <div v-else class="flex gap-2">
            <input v-model.trim="couponInput" class="input-field uppercase" maxlength="40" :placeholder="$t('coupon.placeholder')" :aria-label="$t('coupon.label')" @keydown.enter.prevent="applyCoupon" >
            <button type="button" class="btn-secondary shrink-0" :disabled="!couponInput || checkingCoupon" @click="applyCoupon">{{ $t('coupon.apply') }}</button>
          </div>
          <p v-if="couponError" class="text-xs font-semibold text-danger">{{ couponError }}</p>
        </div>

        <dl class="text-sm space-y-1.5 tnum">
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(cart.subtotal) }}</dd></div>
          <div v-if="coupon" class="flex justify-between text-success"><dt>{{ $t('coupon.discount', { code: coupon.code }) }}</dt><dd>−{{ f.money(coupon.discount) }}</dd></div>
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt><dd>{{ f.money(shipping) }}</dd></div>
          <div class="flex justify-between text-lg font-bold pt-2 border-t border-line"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(Math.max(0, cart.subtotal - (coupon?.discount ?? 0)) + shipping) }}</dd></div>
        </dl>
        <p class="text-xs text-ink-subtle">{{ $t('checkout.price_note') }}</p>

        <p v-if="error" role="alert" class="rounded border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">{{ error }}</p>
        <button type="submit" class="btn-primary w-full min-h-11" :disabled="submitting || !couriers.length || soldOut.size > 0">
          {{ submitting ? $t('common.saving') : $t('checkout.place_order') }}
        </button>
        <p v-if="!authStore.isAuthenticated" class="text-xs text-ink-subtle text-center">
          {{ $t('checkout.guest_hint') }} <NuxtLink to="/login?redirect=/checkout" class="text-primary-ink font-semibold">{{ $t('auth.login') }}</NuxtLink>
        </p>
      </aside>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AddressFields from '../components/shop/AddressFields.vue';
import { addressFromProfile, emptyAddress, formatAddress } from '../domain/models/Address';
import { useCartStore } from '../application/stores/cart';
import { useAuthStore } from '../application/stores/auth';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import { couponRepository } from '../infrastructure/api/CouponRepository';
import { shippingFee, unitPriceFor, type ShippingRate } from '../domain/models/Catalog';
import type { CheckoutInput } from '../domain/models/Order';
import { useFormat } from '../composables/useFormat';
import { useMediaUrl } from '../composables/useMediaUrl';
import { getErrorMessage, httpStatus } from '../utils/errors';

const router = useRouter();
const { t } = useI18n();
const cart = useCartStore();
const authStore = useAuthStore();
const f = useFormat();
const media = useMediaUrl();

const rates = ref<ShippingRate[]>([]);
const couriers = computed(() => rates.value.filter((r) => r.courier !== 'pickup'));
const form = reactive({ recipientName: '', contactPhone: '', courier: '' as CheckoutInput['courier'] | '', note: '' });
const address = reactive(emptyAddress());
const useSaved = ref(true);
const soldOut = ref(new Set<number>());
const submitting = ref(false);
const error = ref('');

const user = computed(() => authStore.user);
const saved = computed(() => (authStore.isCustomer && user.value?.addressDetail && user.value.province ? addressFromProfile(user.value) : null));
const savedAddress = computed(() => (saved.value ? formatAddress(saved.value) : ''));

const shipping = computed(() => {
  const rate = couriers.value.find((r) => r.courier === form.courier);
  return rate ? shippingFee(rate, cart.totalQty) : 0;
});

// ── Coupon ──
const couponInput = ref('');
const coupon = ref<{ code: string; discount: number } | null>(null);
const couponError = ref('');
const checkingCoupon = ref(false);
const cartLines = () => cart.items.map((i) => ({ productId: i.productId, qty: i.qty }));

const checkCode = async (code: string) => {
  checkingCoupon.value = true;
  couponError.value = '';
  try {
    const res = await couponRepository.checkCoupon(code, cartLines());
    if (res.ok) {
      coupon.value = { code: res.code, discount: res.discount };
      couponInput.value = '';
    } else {
      coupon.value = null;
      couponError.value = t(`coupon.refused_${res.reason}`, { min: f.money(res.minSubtotal ?? 0) });
    }
  } catch (err) {
    couponError.value = getErrorMessage(err);
  } finally {
    checkingCoupon.value = false;
  }
};
const applyCoupon = () => { if (couponInput.value) void checkCode(couponInput.value); };
const removeCoupon = () => { coupon.value = null; couponError.value = ''; };
// The discount depends on the cart: check the code again whenever the cart changes.
watch(() => cart.items.map((i) => `${i.productId}:${i.qty}`).join(','), () => {
  if (coupon.value && cart.items.length) void checkCode(coupon.value.code);
});

onMounted(async () => {
  cart.load();
  // A session restored from the refresh cookie carries no saved address yet.
  if (authStore.isCustomer && user.value?.addressDetail === undefined) await authStore.fetchUser();
  if (authStore.isCustomer && user.value) {
    form.recipientName = user.value.fullName || '';
    form.contactPhone = user.value.phone || '';
  }
  try {
    const [loadedRates] = await Promise.all([catalogRepository.getShippingRates(), refreshCart()]);
    rates.value = loadedRates;
    form.courier = (couriers.value[0]?.courier as CheckoutInput['courier']) ?? '';
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});

// Prices and stock may have changed since the items went into the cart.
async function refreshCart() {
  const results = await Promise.allSettled(cart.items.map((i) => catalogRepository.getProduct(i.productId)));
  const fresh = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  cart.refreshPrices(fresh);
  // Only what the server said is gone: a failed request (server down, no network) proves nothing.
  soldOut.value = new Set(cart.items.filter((item, n) => {
    const r = results[n]!;
    return r.status === 'fulfilled' ? !(r.value.inStock && r.value.isActive) : httpStatus(r.reason) === 404;
  }).map((i) => i.productId));
}

const placeOrder = async () => {
  if (!form.courier) return;
  error.value = '';
  submitting.value = true;
  try {
    const input: CheckoutInput = {
      items: cart.items.map((i) => ({ productId: i.productId, qty: i.qty })),
      courier: form.courier,
      recipientName: form.recipientName,
      contactPhone: form.contactPhone,
      note: form.note || undefined,
      couponCode: coupon.value?.code,
    };
    // Sent as parts either way, so the server writes the parcel line.
    input.address = saved.value && useSaved.value ? { ...saved.value } : { ...address };

    const order = await orderRepository.checkout(input);
    cart.clear();
    // The order page shows how to pay and takes the slip.
    await router.push({ path: '/track', query: { orderNo: order.orderNo, phone: form.contactPhone, placed: '1' } });
  } catch (err) {
    error.value = getErrorMessage(err);
    void refreshCart();
  } finally {
    submitting.value = false;
  }
};
</script>
