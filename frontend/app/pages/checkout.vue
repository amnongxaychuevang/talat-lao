<template>
  <div class="w-full max-w-6xl mx-auto flex flex-col gap-3.5 sm:gap-6">
    <NuxtLink to="/" class="btn-ghost self-start px-2 -mb-3 hidden md:inline-flex"><AppIcon name="back" class="h-4 w-4" />{{ $t('shop.continue_shopping') }}</NuxtLink>
    <PageHeader :title="$t('checkout.title')" :subtitle="$t('checkout.subtitle')" />

    <EmptyState v-if="!cart.items.length" class="panel" icon="cart" :message="$t('checkout.empty')">
      <NuxtLink to="/" class="btn-primary hidden md:inline-flex">{{ $t('shop.back_home') }}</NuxtLink>
    </EmptyState>

    <form v-else class="grid gap-3.5 sm:gap-6 lg:grid-cols-[1fr_22rem] items-start" @submit.prevent="placeOrder">
      <div class="flex flex-col gap-3.5 sm:gap-6 min-w-0">
        <div v-if="cart.hasMultipleShops" class="rounded-lg border border-primary/30 bg-primary-soft px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-ink">
          <p class="font-semibold">{{ $t('checkout.multi_shop_title', { count: shopGroups.length }) }}</p>
          <p class="text-xs text-ink-muted mt-0.5">{{ $t('checkout.multi_shop_hint', { count: shopGroups.length }) }}</p>
        </div>
        <!-- Cart (grouped by shop) -->
        <section v-for="group in shopGroups" :key="group.shopId" class="panel overflow-hidden">
          <div class="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-line flex items-center justify-between gap-2">
            <h2 class="font-bold text-sm sm:text-base flex items-center gap-1.5 min-w-0 truncate">
              <AppIcon v-if="shopGroups.length > 1" name="store" class="h-4 w-4 text-primary shrink-0" />
              <span class="truncate">{{ shopGroups.length > 1 ? group.shopName : $t('checkout.items', { count: group.totalQty }) }}</span>
            </h2>
            <span v-if="shopGroups.length > 1" class="text-xs text-ink-muted tnum shrink-0">
              {{ $t('checkout.items', { count: group.totalQty }) }} · {{ f.money(group.subtotal) }}
            </span>
          </div>
          <ul>
            <li v-for="item in group.items" :key="item.productId" class="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-3 border-b border-line last:border-b-0">
              <div class="flex items-center gap-3 min-w-0 flex-1">
                <div class="w-14 h-14 rounded bg-surface-2 overflow-hidden shrink-0 flex items-center justify-center">
                  <img v-if="thumb(item.imageUrl)" :src="thumb(item.imageUrl)!" :alt="pick(item.name, item.nameEn)" class="w-full h-full object-cover" >
                  <AppIcon v-else name="image" class="h-6 w-6 text-ink-subtle" />
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold truncate">{{ pick(item.name, item.nameEn) }}</p>
                  <p class="text-xs text-ink-subtle break-words">{{ item.sku }} · {{ f.money(unitPriceFor(item.standardPrice, item.tiers, item.qty, item.promoPrice, item.memberDiscount)) }}</p>
                  <p v-if="soldOut.has(item.productId)" class="text-xs font-semibold text-danger">{{ $t('checkout.unavailable') }}</p>
                </div>
              </div>
              <!-- − / + change the quantity in one tap; the number can still be typed. Removing is the bin. -->
              <div class="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <div class="flex items-center shrink-0">
                  <button
                    type="button"
                    class="btn-secondary h-9 w-9 px-0 rounded-r-none"
                    :aria-label="$t('shop.less')"
                    :disabled="item.qty <= 1"
                    @click="cart.updateQty(item.productId, item.qty - 1)"
                  >
                    <AppIcon name="minus" class="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    inputmode="numeric"
                    class="input-field h-9 min-h-0 w-12 px-1 py-0 text-center tnum rounded-none border-x-0"
                    :value="item.qty"
                    :aria-label="$t('shop.quantity')"
                    @change="cart.updateQty(item.productId, Math.max(1, Number(($event.target as HTMLInputElement).value) || 1))"
                  >
                  <button
                    type="button"
                    class="btn-secondary h-9 w-9 px-0 rounded-l-none"
                    :aria-label="$t('shop.more')"
                    @click="cart.updateQty(item.productId, item.qty + 1)"
                  >
                    <AppIcon name="plus" class="h-4 w-4" />
                  </button>
                </div>
                <div class="flex items-center gap-2">
                  <p class="sm:w-24 text-right font-semibold tnum whitespace-nowrap">{{ f.money(cart.lineTotal(item)) }}</p>
                  <button type="button" class="btn-ghost px-2 text-danger shrink-0" :aria-label="$t('shop.remove')" @click="cart.remove(item.productId)">
                    <AppIcon name="trash" class="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <!-- Delivery -->
        <section class="panel p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4">
          <h2 class="font-bold text-sm sm:text-base">{{ $t('checkout.delivery') }}</h2>
          <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
            <label class="flex flex-col gap-1.5 min-w-0">
              <span class="text-xs sm:text-sm font-semibold">{{ $t('checkout.recipient') }}</span>
              <input v-model.trim="form.recipientName" class="input-field min-w-0" required maxlength="150" autocomplete="name" >
            </label>
            <label class="flex flex-col gap-1.5 min-w-0">
              <span class="text-xs sm:text-sm font-semibold">{{ $t('checkout.phone') }}</span>
              <div class="flex items-center min-w-0">
                <span class="inline-flex items-center px-2 sm:px-3 h-9 text-xs sm:text-sm font-semibold text-ink-muted bg-surface-2 border border-r-0 border-line-strong rounded-l tnum select-none shrink-0">+85620</span>
                <input v-model="localPhone" type="tel" class="input-field min-w-0 h-9 min-h-0 rounded-l-none tnum" required inputmode="numeric" maxlength="12" placeholder="55123456" autocomplete="tel-national" >
              </div>
            </label>
          </div>

          <!-- Where to: the main address, one from the address book, or another one typed here -->
          <div v-if="savedAddress || book.length" class="flex flex-col gap-2">
            <label v-if="savedAddress" :class="choiceClass('main')">
              <input v-model="choice" type="radio" value="main" class="mt-1" >
              <span><span class="font-semibold">{{ $t('checkout.use_saved') }}</span><br ><span class="text-ink-muted">{{ savedAddress }}</span></span>
            </label>
            <label v-for="a in book" :key="a.addressId" :class="choiceClass(a.addressId)">
              <input v-model="choice" type="radio" :value="a.addressId" class="mt-1" >
              <span>
                <span class="font-semibold">{{ a.label }}</span>
                <span class="text-ink-muted"> · {{ a.recipientName }} · <span class="tnum">{{ a.phone }}</span></span><br >
                <span class="text-ink-muted">{{ formatAddress(a) }}</span>
              </span>
            </label>
            <label :class="choiceClass('other')">
              <input v-model="choice" type="radio" value="other" class="mt-1" >
              <span class="font-semibold">{{ $t('checkout.use_other') }}</span>
            </label>
          </div>
          <template v-if="choice === 'other'">
            <AddressFields :model-value="address" />
            <!-- Signed-in customers can keep a new address for next time -->
            <div v-if="authStore.isCustomer && book.length < MAX_SAVED_ADDRESSES" class="flex flex-wrap items-center gap-2 text-sm">
              <label class="flex items-center gap-2"><input v-model="keepAddress" type="checkbox">{{ $t('addressBook.keep') }}</label>
              <input v-if="keepAddress" v-model.trim="keepLabel" class="input-field h-9 py-0 w-48" maxlength="50" :placeholder="$t('addressBook.label_hint')" :aria-label="$t('addressBook.label')">
            </div>
          </template>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.note') }}</span>
            <textarea v-model.trim="form.note" rows="2" class="input-field" maxlength="1000" />
          </label>
        </section>
      </div>

      <!-- Summary -->
      <aside class="panel p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24">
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
            <span class="text-sm tnum">{{ f.money(shippingForRate(rate)) }}</span>
          </label>
          <p v-if="!couriers.length" class="text-sm text-danger">{{ $t('checkout.no_courier') }}</p>
        </fieldset>

        <!-- How to pay: cash on delivery only through couriers that collect it -->
        <fieldset v-if="couriers.length" class="flex flex-col gap-2">
          <legend class="text-sm font-semibold mb-1">{{ $t('cod.method_label') }}</legend>
          <label :class="['flex items-start gap-2 px-3 py-2 rounded border cursor-pointer', form.paymentMethod === 'transfer' ? 'border-primary bg-primary-soft' : 'border-line-strong']">
            <input v-model="form.paymentMethod" type="radio" value="transfer" class="mt-1" >
            <span class="flex flex-col">
              <span class="text-sm font-semibold">{{ $t('cod.transfer') }}</span>
              <span class="text-xs text-ink-subtle">{{ $t('cod.transfer_hint') }}</span>
            </span>
          </label>
          <label
            :class="['flex items-start gap-2 px-3 py-2 rounded border', !chosenRate?.codEnabled ? 'opacity-60 cursor-not-allowed border-line' : 'cursor-pointer', form.paymentMethod === 'cod' ? 'border-primary bg-primary-soft' : 'border-line-strong']"
          >
            <input v-model="form.paymentMethod" type="radio" value="cod" class="mt-1" :disabled="!chosenRate?.codEnabled" >
            <span class="flex-1 flex flex-col">
              <span class="flex items-center justify-between gap-2 text-sm font-semibold">
                {{ $t('cod.cod') }}
                <span v-if="chosenRate?.codEnabled && chosenRate.codFee" class="text-xs font-normal tnum text-ink-muted">+{{ f.money(chosenRate.codFee) }}</span>
              </span>
              <span class="text-xs text-ink-subtle">{{ chosenRate?.codEnabled ? $t('cod.cod_hint') : $t('cod.not_available', { courier: chosenCourierLabel }) }}</span>
            </span>
          </label>
        </fieldset>

        <!-- Couriers in Laos deliver to their branches: where the customer collects the parcel -->
        <label v-if="couriers.length" class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.destination_branch') }}</span>
          <input
            v-model.trim="form.destinationBranch"
            class="input-field"
            required
            maxlength="150"
            :placeholder="$t('checkout.destination_branch_hint', { courier: chosenCourierLabel })"
          >
          <span class="text-xs text-ink-subtle">{{ $t('checkout.destination_branch_help') }}</span>
        </label>

        <!-- Coupon: the server works out what it takes off, and checks it again when ordering -->
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('coupon.label') }}</span>
          <div v-if="coupon" class="flex items-center justify-between gap-2 rounded border border-success-line bg-success-soft px-3 py-2 text-sm">
            <span class="font-semibold text-success inline-flex items-center gap-1"><AppIcon name="ticket" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ coupon.code }}</span>
            <button type="button" class="btn-ghost px-2 text-xs" @click="removeCoupon">{{ $t('shop.remove') }}</button>
          </div>
          <div v-else class="flex gap-2">
            <input v-model.trim="couponInput" class="input-field uppercase" maxlength="40" :placeholder="$t('coupon.placeholder')" :aria-label="$t('coupon.label')" @keydown.enter.prevent="applyCoupon" >
            <button type="button" class="btn-secondary shrink-0" :disabled="!couponInput || checkingCoupon" @click="applyCoupon"><AppIcon name="tag" class="h-4 w-4" />{{ $t('coupon.apply') }}</button>
          </div>
          <p v-if="couponError" class="text-xs font-semibold text-danger">{{ couponError }}</p>
        </div>

        <!-- Loyalty points: spend them as a discount (the server checks the balance and the cap again) -->
        <label v-if="pointsOffer.points > 0" class="flex items-start gap-2 rounded border border-line-strong px-3 py-2 text-sm cursor-pointer">
          <input v-model="usePoints" type="checkbox" class="mt-1">
          <span>
            <span class="font-semibold">{{ $t('points.use', { count: f.number(pointsOffer.points) }) }}</span>
            <span class="text-success font-semibold"> −{{ f.money(pointsOffer.discount) }}</span>
            <span class="block text-xs text-ink-subtle">{{ $t('points.you_have', { count: f.number(pointsBalance) }) }}</span>
          </span>
        </label>

        <dl class="text-sm space-y-1.5 tnum">
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(cart.subtotal) }}</dd></div>
          <!-- Buy X get Y free: priced by the server for this cart, per shop -->
          <div v-for="q in dealQuotes" :key="q.shopId" class="flex justify-between text-success"><dt class="inline-flex items-center gap-1"><AppIcon name="gift" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ q.applied.map((a) => a.name).join(', ') }}</dt><dd>−{{ f.money(q.discount) }}</dd></div>
          <div v-if="coupon" class="flex justify-between text-success"><dt>{{ $t('coupon.discount', { code: coupon.code }) }}</dt><dd>−{{ f.money(couponDiscount) }}</dd></div>
          <div v-if="pointsUsedNow" class="flex justify-between text-success"><dt>{{ $t('points.used_on_bill', { count: f.number(pointsOffer.points) }) }}</dt><dd>−{{ f.money(pointsOffer.discount) }}</dd></div>
          <div class="flex justify-between">
            <dt class="text-ink-muted">
              {{ $t('checkout.shipping') }}
              <span v-if="cart.hasMultipleShops" class="text-xs">{{ $t('checkout.shipping_shops', { count: shopGroups.length }) }}</span>
            </dt>
            <dd>{{ f.money(shipping) }}</dd>
          </div>
          <div class="flex justify-between text-lg font-bold pt-2 border-t border-line"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(grandTotal) }}</dd></div>
        </dl>
        <!-- A coupon belongs to one shop and lands only on that shop's bill -->
        <p v-if="cart.hasMultipleShops && coupon && couponShop" class="text-xs text-ink-muted">
          {{ $t('checkout.coupon_for_shop', { shop: couponShop.shopName }) }}
        </p>
        <p class="text-xs text-ink-subtle">{{ $t('checkout.price_note') }}</p>

        <FormError :message="error" />
        <button type="submit" class="btn-primary w-full" :disabled="submitting || !couriers.length || soldOut.size > 0">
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
import { salesRepository } from '../infrastructure/api/SalesRepository';
import type { DealQuote } from '../domain/models/Sales';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AddressFields from '../components/shop/AddressFields.vue';
import { addressFromProfile, emptyAddress, formatAddress, MAX_SAVED_ADDRESSES, type SavedAddress } from '../domain/models/Address';
import { useCartStore } from '../application/stores/cart';
import { useAuthStore } from '../application/stores/auth';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { orderRepository } from '../infrastructure/api/OrderRepository';
import { couponRepository } from '../infrastructure/api/CouponRepository';
import { shippingFee, shippingFor, unitPriceFor, type ShippingRate } from '../domain/models/Catalog';
import type { CheckoutInput, PaymentMethod } from '../domain/models/Order';
import { useFormat } from '../composables/useFormat';
import { useThumbUrl } from '../composables/useMediaUrl';
import { getErrorMessage, httpStatus } from '../utils/errors';
import { useLocalized } from '../composables/useLocalized';
import { addressRepository } from '../infrastructure/api/AddressRepository';
import { trackBeginCheckout, trackPurchase } from '../composables/useAnalytics';
import { loyaltyRepository } from '../infrastructure/api/LoyaltyRepository';
import { redeemPoints, type LoyaltyRules } from '../domain/models/Loyalty';

const { pick } = useLocalized();

const router = useRouter();
const { t, locale } = useI18n();
const cart = useCartStore();
const authStore = useAuthStore();
const f = useFormat();
const thumb = useThumbUrl();

const rates = ref<ShippingRate[]>([]);
const couriers = computed(() => rates.value.filter((r) => r.courier !== 'pickup'));
const form = reactive({ recipientName: '', contactPhone: '', courier: '' as CheckoutInput['courier'] | '', destinationBranch: '', note: '', paymentMethod: 'transfer' as PaymentMethod, contactEmail: '' });
const localPhone = computed({
  get: () => form.contactPhone.replace(/^\+?85620|^0?20/, ''),
  set: (val: string) => {
    const digits = val.replace(/\D/g, '').replace(/^(?:85620|0?20)/, '').slice(0, 8);
    form.contactPhone = digits ? `+85620${digits}` : '';
  },
});
const chosenRate = computed(() => couriers.value.find((r) => r.courier === form.courier));
const chosenCourierLabel = computed(() => chosenRate.value?.label ?? '');
// A courier that does not collect cash: back to paying by transfer.
watch(chosenRate, (r) => { if (!r?.codEnabled) form.paymentMethod = 'transfer'; });
const address = reactive(emptyAddress());
// 'main' (profile address), an address-book id, or 'other' (typed here).
const choice = ref<'main' | 'other' | number>('other');
const book = ref<SavedAddress[]>([]);
const keepAddress = ref(false);
const keepLabel = ref('');
const choiceClass = (value: 'main' | 'other' | number) => [
  'flex items-start gap-2 rounded border px-3 py-2 text-sm cursor-pointer',
  choice.value === value ? 'border-primary bg-primary-soft' : 'border-line-strong',
];
const soldOut = ref(new Set<number>());
const submitting = ref(false);
const error = ref('');

const user = computed(() => authStore.user);
const saved = computed(() => (authStore.isCustomer && user.value?.addressDetail && user.value.province ? addressFromProfile(user.value) : null));
const savedAddress = computed(() => (saved.value ? formatAddress(saved.value) : ''));
// Picking an address-book entry also fills who receives it; back to the main one restores the profile's.
watch(choice, (c) => {
  const entry = typeof c === 'number' ? book.value.find((a) => a.addressId === c) : null;
  if (entry) Object.assign(form, { recipientName: entry.recipientName, contactPhone: entry.phone });
  else if (c === 'main' && user.value) Object.assign(form, { recipientName: user.value.fullName || form.recipientName, contactPhone: user.value.phone || form.contactPhone });
});

const shopGroups = computed(() => {
  const map = new Map<number, { shopId: number; shopName: string; items: typeof cart.items; totalQty: number; subtotal: number }>();
  for (const item of cart.items) {
    const sid = item.shopId ?? 1;
    let group = map.get(sid);
    if (!group) {
      group = { shopId: sid, shopName: item.shopName || t('product_page.shop'), items: [], totalQty: 0, subtotal: 0 };
      map.set(sid, group);
    }
    group.items.push(item);
    group.totalQty += item.qty;
    group.subtotal += cart.lineTotal(item);
  }
  return [...map.values()];
});

const shippingForRate = (rate: ShippingRate) => shopGroups.value.reduce((sum, g) => sum + shippingFee(rate, g.totalQty), 0);

const shipping = computed(() => {
  const rate = chosenRate.value;
  if (!rate) return 0;
  return shopGroups.value.reduce((sum, g) => sum + shippingFor(rate, g.totalQty, form.paymentMethod === 'cod'), 0);
});

// ── Coupon ──
// The server splits the cart into one bill per shop; a coupon belongs to one shop and only takes
// money off that shop's bill (same rules as CreateOrderUseCase).
const couponInput = ref('');
const coupon = ref<{ code: string; discount: number; freeShipping?: boolean; shopId: number | null } | null>(null);
const couponShop = computed(() => (coupon.value ? shopGroups.value.find((g) => g.shopId === coupon.value!.shopId) ?? null : null));
const shippingOf = (group: { totalQty: number }) => {
  const rate = chosenRate.value;
  return rate ? shippingFor(rate, group.totalQty, form.paymentMethod === 'cod') : 0;
};
// Free shipping takes off the shipping of the coupon shop's bill.
const couponDiscount = computed(() => (coupon.value?.freeShipping ? (couponShop.value ? shippingOf(couponShop.value) : 0) : coupon.value?.discount ?? 0));
const couponError = ref('');
const checkingCoupon = ref(false);
// Loyalty points: spent bill by bill, each within the cap (same rule as the server).
const loyaltyRules = ref<LoyaltyRules | null>(null);
const pointsBalance = ref(0);
const usePoints = ref(false);
// "Buy X get Y free": the server works the money off out per shop bill (the same rule as at ordering).
const dealQuotes = ref<DealQuote[]>([]);
const dealOf = (shopId: number) => dealQuotes.value.find((q) => q.shopId === shopId)?.discount ?? 0;
const dealDiscount = computed(() => dealQuotes.value.reduce((t, q) => t + q.discount, 0));
const loadDeals = async () => {
  if (!cart.items.length) { dealQuotes.value = []; return; }
  dealQuotes.value = await salesRepository.quoteDeals(cart.items.map((i) => ({ productId: i.productId, qty: i.qty }))).catch(() => []);
};

const pointsOffer = computed(() => {
  if (!loyaltyRules.value || !authStore.isCustomer) return { points: 0, discount: 0 };
  let left = pointsBalance.value;
  let points = 0;
  let discount = 0;
  for (const g of shopGroups.value) {
    const off = (coupon.value && !coupon.value.freeShipping && couponShop.value?.shopId === g.shopId ? coupon.value.discount : 0) + dealOf(g.shopId);
    const r = redeemPoints(left, Math.max(0, g.subtotal - off), loyaltyRules.value);
    left -= r.points;
    points += r.points;
    discount += r.discount;
  }
  return { points, discount };
});
const pointsUsedNow = computed(() => usePoints.value && pointsOffer.value.points > 0);
const grandTotal = computed(() => Math.max(0, cart.subtotal - dealDiscount.value - couponDiscount.value - (pointsUsedNow.value ? pointsOffer.value.discount : 0) + shipping.value));
// The whole cart: the server finds the coupon's shop in it.
const cartLines = () => cart.items.map((i) => ({ productId: i.productId, qty: i.qty }));

const checkCode = async (code: string) => {
  checkingCoupon.value = true;
  couponError.value = '';
  try {
    const res = await couponRepository.checkCoupon(code, cartLines(), form.contactPhone);
    if (res.ok) {
      coupon.value = { code: res.code, discount: res.discount, freeShipping: res.freeShipping, shopId: res.shopId ?? null };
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
  void loadDeals();
  if (coupon.value && cart.items.length) void checkCode(coupon.value.code);
});

const cartItems = () => cart.items.map((i) => ({ productId: i.productId, name: i.name, price: i.standardPrice, qty: i.qty }));
onMounted(async () => {
  cart.load();
  void loadDeals();
  if (!cart.items.length) return;
  trackBeginCheckout(cartItems());
  // A session restored from the refresh cookie carries no saved address yet.
  if (authStore.isCustomer && user.value?.addressDetail === undefined) await authStore.fetchUser();
  if (authStore.isCustomer && user.value) {
    form.recipientName = user.value.fullName || '';
    form.contactPhone = user.value.phone || '';
    form.contactEmail = user.value.email || '';
    choice.value = saved.value ? 'main' : 'other';
    book.value = await addressRepository.list().catch(() => []);
    // Points: only when the shop has them on and the customer holds some.
    const rules = await loyaltyRepository.getRules().catch(() => null);
    if (rules?.enabled) {
      loyaltyRules.value = rules;
      pointsBalance.value = (await loyaltyRepository.getMine({ limit: 1 }).catch(() => null))?.balance ?? 0;
    }
    if (!saved.value && book.value[0]) choice.value = book.value[0].addressId;
  }
  try {
    const [loadedRates] = await Promise.all([catalogRepository.getShippingRates(), refreshCart()]);
    rates.value = loadedRates;
    form.courier = (couriers.value[0]?.courier as CheckoutInput['courier']) ?? '';
    await rememberLastBranch();
  } catch (err) {
    error.value = getErrorMessage(err);
  }
});

// A returning customer: same courier and branch as their latest order (they can still change both).
async function rememberLastBranch() {
  if (!authStore.isCustomer) return;
  try {
    const last = (await orderRepository.getMyOrders({ page: 1, limit: 1 })).orders[0];
    if (!last?.destinationBranch) return;
    if (last.courier && couriers.value.some((r) => r.courier === last.courier)) form.courier = last.courier as CheckoutInput['courier'];
    form.destinationBranch = last.destinationBranch;
  } catch {
    // Only a convenience: the box stays empty.
  }
}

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
    const entry = typeof choice.value === 'number' ? book.value.find((a) => a.addressId === choice.value) : null;
    const resolvedAddress = entry
      ? { detail: entry.detail, province: entry.province, district: entry.district, village: entry.village }
      : choice.value === 'main' && saved.value ? { ...saved.value } : { ...address };

    // One request for the whole cart: the server makes one bill per shop, all or none
    // (stock, coupon and points stay right even when one shop's part fails).
    const input: CheckoutInput = {
      items: cart.items.map((i) => ({ productId: i.productId, qty: i.qty })),
      courier: form.courier,
      destinationBranch: form.destinationBranch,
      paymentMethod: form.paymentMethod,
      recipientName: form.recipientName,
      contactPhone: form.contactPhone,
      contactEmail: form.contactEmail || undefined,
      lang: locale.value === 'en' ? 'en' : 'lo',
      note: form.note || undefined,
      couponCode: coupon.value?.code,
      usePoints: pointsUsedNow.value ? pointsOffer.value.points : undefined,
      address: resolvedAddress,
    };
    const createdOrders = await orderRepository.checkout(input);
    for (const order of createdOrders) {
      const lines = order.items ?? [];
      trackPurchase(order.orderNo, lines.map((l) => ({ productId: l.productId, name: l.name, price: l.unitPrice ?? 0, qty: l.qty })), order.totalAmount ?? 0);
    }
    cart.clear();

    // Keep the typed address for next time (the order is placed either way).
    if (keepAddress.value && choice.value === 'other' && authStore.isCustomer) {
      await addressRepository.create({
        label: keepLabel.value || t('addressBook.default_label'), recipientName: form.recipientName, phone: form.contactPhone, ...address,
      }).catch(() => undefined);
    }

    const first = createdOrders[0]!;
    if (createdOrders.length > 1 && authStore.isCustomer) {
      await router.push('/account/orders');
    } else {
      const extra = createdOrders.slice(1).map((o) => o.orderNo).join(',');
      await router.push({
        path: '/track',
        query: { orderNo: first.orderNo, phone: form.contactPhone, placed: '1', ...(extra ? { extra } : {}) },
      });
    }
  } catch (err) {
    error.value = getErrorMessage(err);
    void refreshCart();
  } finally {
    submitting.value = false;
  }
};
</script>
