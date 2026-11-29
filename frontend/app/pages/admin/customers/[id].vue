<template>
  <div class="flex flex-col gap-5 page-enter">
    <NuxtLink to="/admin/customers" class="btn-ghost self-start px-2"><AppIcon name="back" class="h-4 w-4" />{{ $t('nav.customers') }}</NuxtLink>

    <LoadingSpinner v-if="!customer && !error" />
    <ErrorState v-else-if="!customer" class="panel" :message="error" />
    <template v-else>
      <PageHeader :title="customer.fullName || customer.username" :subtitle="`${customer.username} · ${customer.phone ?? ''}`">
        <span v-if="customer.discountPercent" class="badge-warning h-9 px-3.5 text-sm rounded">{{ $t('customer.discount_badge', { percent: customer.discountPercent }) }}</span>
        <span :class="[customer.isActive ? 'badge-success' : 'badge-danger', 'h-9 px-3.5 text-sm rounded']">{{ customer.isActive ? $t('account.active') : $t('account.banned') }}</span>
        <button type="button" :class="customer.isActive ? 'btn-danger' : 'btn-secondary'" @click="toggleBan">{{ customer.isActive ? $t('account.ban') : $t('account.unban') }}</button>
        <button v-if="authStore.isAdmin" type="button" class="btn-danger" @click="remove"><AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}</button>
      </PageHeader>

      <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard :label="$t('customer.orders')" :value="f.number(customer.totalOrders)" icon="receipt" />
        <StatCard :label="$t('customer.total_spent')" :value="f.money(customer.totalSpent)" icon="wallet" tone="success" />
        <StatCard :label="$t('customer.last_order')" :value="customer.lastOrderAt ? f.date(customer.lastOrderAt) : '—'" icon="chart" />
        <StatCard :label="$t('customer.joined')" :value="f.date(customer.createdAt)" icon="user" />
      </section>

      <div class="grid gap-5 xl:grid-cols-[1fr_24rem] items-start">
        <!-- Step prices for this customer -->
        <section class="panel overflow-hidden">
          <header class="px-5 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-bold">{{ $t('price.title') }}</h2>
              <p class="text-xs text-ink-subtle">{{ $t('price.hint') }}</p>
            </div>
            <SearchInput v-model="priceInput" :placeholder="$t('product.search_placeholder')" @input="onPriceInput" @clear="clearPrice" />
          </header>
          <LoadingSpinner v-if="pricesLoading" padding="py-10" />
          <div v-else class="overflow-x-auto max-h-[36rem]">
            <table class="data-table w-full min-w-max">
              <thead>
                <tr>
                  <th>{{ $t('product.sku') }}</th>
                  <th>{{ $t('product.name') }}</th>
                  <th class="text-right">{{ $t('product.price') }}</th>
                  <th>{{ $t('price.steps') }}</th>
                  <th class="w-16 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in prices" :key="p.productId">
                  <td class="font-mono text-xs">{{ p.sku }}</td>
                  <td>{{ p.name }}<span v-if="!p.isActive" class="ml-1.5 badge-neutral">{{ $t('product.hidden') }}</span></td>
                  <td class="text-right tnum text-ink-muted">{{ f.money(p.standardPrice) }}</td>
                  <td>
                    <span v-if="!p.tiers.length" class="text-ink-subtle">{{ $t('price.shop_price') }}</span>
                    <span v-for="tier in sorted(p.tiers)" v-else :key="tier.minQty" class="inline-block mr-2 badge-success tnum">≥{{ tier.minQty }}: {{ f.money(tier.price) }}</span>
                  </td>
                  <td class="text-right"><button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openTiers(p)"><AppIcon name="edit" class="h-4 w-4" /></button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div class="flex flex-col gap-5">
        <!-- Loyalty points: balance and history; admin may add or take with a reason -->
        <PointsHistory :account="points" :rules="pointRules" :loading="pointsLoading" @page="loadPoints">
          <template v-if="authStore.isAdmin" #actions>
            <form class="flex flex-wrap items-center gap-2" @submit.prevent="adjustPoints">
              <input v-model.number="adjust.points" type="number" step="1" class="input-field w-24 h-9 py-0 text-right tnum" :placeholder="$t('points.adjust_points')" :aria-label="$t('points.adjust_points')" required>
              <input v-model.trim="adjust.note" class="input-field w-40 h-9 py-0" maxlength="255" :placeholder="$t('points.adjust_note')" :aria-label="$t('points.adjust_note')" required>
              <button type="submit" class="btn-secondary h-9" :disabled="adjust.busy"><AppIcon name="check" class="h-4 w-4" />{{ $t('points.adjust') }}</button>
            </form>
          </template>
        </PointsHistory>

        <!-- Regular customer: percent off everything; never stacks with step prices or promotions -->
        <!-- Account-wide (changes prices in every shop): platform admin only -->
        <form v-if="authStore.isPlatformAdmin" class="panel p-5 flex flex-col gap-3" @submit.prevent="saveDiscount">
          <h2 class="font-bold inline-flex items-center gap-1.5"><AppIcon name="badge" class="h-4 w-4 inline-block align-[-2px] shrink-0" />{{ $t('customer.discount_title') }}</h2>
          <p class="text-xs text-ink-subtle">{{ $t('customer.discount_hint') }}</p>
          <div class="flex items-center gap-2">
            <input v-model="discount" type="number" min="0" max="99" step="0.5" inputmode="decimal" class="input-field w-28 text-right tnum" :placeholder="$t('customer.discount_none')" :aria-label="$t('customer.discount_title')" >
            <span class="font-semibold">%</span>
            <button type="submit" class="btn-primary ml-auto" :disabled="savingDiscount"><AppIcon name="check" class="h-4 w-4" />{{ savingDiscount ? $t('common.saving') : $t('common.save') }}</button>
          </div>
        </form>

        <!-- Profile -->
        <form class="panel p-5 flex flex-col gap-3" @submit.prevent="saveProfile">
          <h2 class="font-bold">{{ $t('customer.profile') }}</h2>
          <input v-model.trim="profile.fullName" class="input-field" :placeholder="$t('auth.full_name')" :aria-label="$t('auth.full_name')" maxlength="150" >
          <PhoneInput v-model="profile.phone" />
          <AddressFields :model-value="address" :required="false" />
          <input v-if="authStore.isPlatformAdmin" v-model="profile.password" type="password" class="input-field" :placeholder="$t('customer.new_password')" :aria-label="$t('customer.new_password')" minlength="6" maxlength="100" autocomplete="new-password" >
          <FormError :message="profileError" />
          <button type="submit" class="btn-primary self-start" :disabled="savingProfile"><AppIcon name="check" class="h-4 w-4" />{{ savingProfile ? $t('common.saving') : $t('common.save') }}</button>
        </form>
        </div>
      </div>
    </template>

    <AppModal v-model:open="tiersOpen" :title="tierProduct?.name ?? ''" :subtitle="tierProduct ? `${tierProduct.sku} · ${$t('product.price')} ${f.money(tierProduct.standardPrice)}` : ''">
      <form id="tier-form" class="flex flex-col gap-3" @submit.prevent="saveTiers">
        <p class="text-sm text-ink-muted">{{ $t('price.editor_hint') }}</p>
        <div v-for="(tier, i) in tierRows" :key="i" class="flex items-center gap-2">
          <label class="flex-1 flex items-center gap-2">
            <span class="text-sm text-ink-muted whitespace-nowrap">{{ $t('price.from_qty') }}</span>
            <input v-model.number="tier.minQty" type="number" min="1" class="input-field tnum" required >
          </label>
          <label class="flex-1 flex items-center gap-2">
            <span class="text-sm text-ink-muted whitespace-nowrap">{{ $t('price.unit') }}</span>
            <input v-model.number="tier.price" type="number" min="0" step="0.01" class="input-field tnum" required >
          </label>
          <button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('shop.remove')" @click="tierRows.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button>
        </div>
        <button type="button" class="btn-secondary self-start" @click="addTier"><AppIcon name="plus" class="h-4 w-4" />{{ $t('price.add_step') }}</button>
        <FormError :message="tierError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="tiersOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="tier-form" class="btn-primary" :disabled="savingTiers"><AppIcon name="check" class="h-4 w-4" />{{ savingTiers ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AddressFields from '../../../components/shop/AddressFields.vue';
import { addressFromProfile, addressToProfile, emptyAddress } from '../../../domain/models/Address';
import { customerRepository } from '../../../infrastructure/api/CustomerRepository';
import type { Customer } from '../../../domain/models/User';
import type { CustomerProductPrice, PriceTier } from '../../../domain/models/Catalog';
import { useAuthStore } from '../../../application/stores/auth';
import { useDialog } from '../../../composables/useDialog';
import { useFormat } from '../../../composables/useFormat';
import { useSearch } from '../../../composables/useSearch';
import { getErrorMessage } from '../../../utils/errors';
import PointsHistory from '../../../components/shop/PointsHistory.vue';
import { loyaltyRepository } from '../../../infrastructure/api/LoyaltyRepository';
import type { LoyaltyAccount, LoyaltyRules } from '../../../domain/models/Loyalty';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const customerId = Number(route.params.id);

const points = ref<LoyaltyAccount | null>(null);
const pointRules = ref<LoyaltyRules | null>(null);
const pointsLoading = ref(false);
const adjust = reactive({ points: '' as number | string, note: '', busy: false });
const loadPoints = async (page = 1) => {
  pointsLoading.value = true;
  try {
    points.value = await loyaltyRepository.getCustomer(customerId, { page });
  } catch {
    points.value = null;
  } finally {
    pointsLoading.value = false;
  }
};
const adjustPoints = async () => {
  adjust.busy = true;
  try {
    await loyaltyRepository.adjust(customerId, Number(adjust.points), adjust.note);
    Object.assign(adjust, { points: '', note: '' });
    await loadPoints(1);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    adjust.busy = false;
  }
};
onMounted(() => {
  void loadPoints(1);
  loyaltyRepository.getRules().then((r) => { pointRules.value = r; }).catch(() => undefined);
});

const customer = ref<Customer | null>(null);
const error = ref('');
const profile = reactive({ fullName: '', phone: '', password: '' });
const address = reactive(emptyAddress());
const savingProfile = ref(false);
const profileError = ref('');

const discount = ref<string | number>('');
const savingDiscount = ref(false);

const fill = (c: Customer) => {
  customer.value = c;
  discount.value = c.discountPercent ?? '';
  Object.assign(profile, { fullName: c.fullName ?? '', phone: c.phone ?? '', password: '' });
  Object.assign(address, addressFromProfile(c));
};

const saveProfile = async () => {
  savingProfile.value = true;
  profileError.value = '';
  try {
    fill(await customerRepository.updateCustomer(customerId, {
      fullName: profile.fullName, phone: profile.phone || undefined, ...addressToProfile(address),
      password: profile.password || undefined,
    }));
    void dialog.success(t('common.saved'));
  } catch (err) {
    profileError.value = getErrorMessage(err);
  } finally {
    savingProfile.value = false;
  }
};

const saveDiscount = async () => {
  savingDiscount.value = true;
  try {
    const percent = discount.value === '' || discount.value === null ? null : Number(discount.value);
    fill(await customerRepository.updateCustomer(customerId, { discountPercent: percent }));
    void dialog.success(t('common.saved'));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    savingDiscount.value = false;
  }
};

const toggleBan = async () => {
  const c = customer.value!;
  await dialog.confirm({
    message: t(c.isActive ? 'account.ban_confirm' : 'account.unban_confirm', { name: c.fullName || c.username }),
    tone: c.isActive ? 'danger' : 'primary',
    onConfirm: async () => fill(await customerRepository.setCustomerActive(customerId, !c.isActive)),
  });
};

const remove = async () => {
  const ok = await dialog.confirm({
    message: t('customer.delete_confirm', { name: customer.value?.username }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => customerRepository.deleteCustomer(customerId),
  });
  if (ok) await router.push('/admin/customers');
};

// ── Step prices ──
const prices = ref<CustomerProductPrice[]>([]);
const pricesLoading = ref(false);
const sorted = (tiers: PriceTier[]) => [...tiers].sort((a, b) => a.minQty - b.minQty);

const loadPrices = async () => {
  pricesLoading.value = true;
  try {
    prices.value = await customerRepository.getCustomerPrices(customerId, { search: priceSearch.value });
  } finally {
    pricesLoading.value = false;
  }
};
const { input: priceInput, search: priceSearch, onInput: onPriceInput, clear: clearPrice } = useSearch(loadPrices);

const tiersOpen = ref(false);
const tierProduct = ref<CustomerProductPrice | null>(null);
const tierRows = ref<PriceTier[]>([]);
const savingTiers = ref(false);
const tierError = ref('');

const openTiers = (p: CustomerProductPrice) => {
  tierProduct.value = p;
  tierRows.value = p.tiers.length ? sorted(p.tiers).map((x) => ({ ...x })) : [{ minQty: 1, price: p.standardPrice }];
  tierError.value = '';
  tiersOpen.value = true;
};

const addTier = () => {
  const last = tierRows.value[tierRows.value.length - 1];
  tierRows.value.push({ minQty: last ? last.minQty * 10 : 1, price: last?.price ?? tierProduct.value?.standardPrice ?? 0 });
};

const saveTiers = async () => {
  if (!tierProduct.value) return;
  savingTiers.value = true;
  tierError.value = '';
  try {
    const saved = await customerRepository.setCustomerPrice(customerId, tierProduct.value.productId, tierRows.value);
    tierProduct.value.tiers = saved;
    tiersOpen.value = false;
  } catch (err) {
    tierError.value = getErrorMessage(err);
  } finally {
    savingTiers.value = false;
  }
};

onMounted(async () => {
  try {
    fill(await customerRepository.getCustomer(customerId));
  } catch (err) {
    error.value = getErrorMessage(err);
    return;
  }
  void loadPrices();
});
</script>
