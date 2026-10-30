<template>
  <div class="flex flex-col gap-5 page-enter">
    <form class="grid gap-5 xl:grid-cols-[1fr_24rem] items-start" @submit.prevent="submit">
      <section class="panel overflow-hidden">
        <div class="px-5 py-4 border-b border-line flex flex-col gap-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('pos.customer') }}</span>
            <CustomerPicker v-model="customer" />
            <span class="text-xs text-ink-subtle">{{ $t('pos.customer_hint') }}</span>
            <span v-if="memberDiscount" class="badge-warning self-start">{{ $t('customer.discount_badge', { percent: memberDiscount }) }}</span>
          </label>
          <!-- Not a filter: picking a product adds it to the bill -->
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('pos.products') }}</span>
            <ProductPicker :placeholder="$t('bill.add_product')" @pick="add" />
          </div>
        </div>

        <EmptyState v-if="!lines.length" :message="$t('pos.empty')" icon="cart" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th>{{ $t('product.sku') }}</th>
                <th>{{ $t('product.name') }}</th>
                <th class="text-right">{{ $t('product.stock') }}</th>
                <th class="w-28 text-right">{{ $t('order.qty') }}</th>
                <th class="text-right">{{ $t('bill.unit_price') }}</th>
                <th class="text-right">{{ $t('bill.line_total') }}</th>
                <th class="w-12" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(line, i) in lines" :key="line.product.productId">
                <td class="font-mono text-xs">{{ line.product.sku }}</td>
                <td>{{ line.product.name }}</td>
                <td :class="['text-right tnum', (line.product.stockQty ?? 0) < line.qty ? 'text-danger font-semibold' : 'text-ink-muted']">{{ line.product.stockQty }}</td>
                <td class="text-right"><input v-model.number="line.qty" type="number" min="1" class="input-field w-24 text-right tnum" ></td>
                <td class="text-right tnum">{{ f.money(unit(line)) }}</td>
                <td class="text-right tnum font-semibold">{{ f.money(unit(line) * (line.qty || 0)) }}</td>
                <td><button type="button" class="btn-ghost px-1.5 text-danger" :aria-label="$t('shop.remove')" @click="lines.splice(i, 1)"><AppIcon name="trash" class="h-4 w-4" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <aside class="panel p-5 flex flex-col gap-3 xl:sticky xl:top-24">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('order.courier') }}</span>
          <select v-model="form.courier" class="input-field">
            <option v-for="r in rates" :key="r.courier" :value="r.courier">{{ $t(`courier.${r.courier}`) }} · {{ f.money(shippingFee(r, pieces)) }}</option>
          </select>
        </label>
        <template v-if="form.courier !== 'pickup'">
          <input v-model.trim="form.recipientName" class="input-field" :placeholder="$t('checkout.recipient')" :aria-label="$t('checkout.recipient')" maxlength="150" >
          <input v-model.trim="form.contactPhone" class="input-field tnum" :placeholder="$t('checkout.phone')" :aria-label="$t('checkout.phone')" maxlength="20" >
          <textarea v-model.trim="form.shippingAddress" rows="3" class="input-field" :placeholder="customer ? $t('pos.address_default') : $t('order.ship_to')" :aria-label="$t('order.ship_to')" maxlength="1000" />
        </template>
        <label class="flex items-center justify-between gap-2">
          <span class="text-sm font-semibold">{{ $t('order.discount') }}</span>
          <input v-model.number="form.discount" type="number" min="0" step="0.01" class="input-field w-32 text-right tnum" >
        </label>
        <textarea v-model.trim="form.staffNote" rows="2" class="input-field" :placeholder="$t('bill.staff_note')" :aria-label="$t('bill.staff_note')" maxlength="1000" />
        <label class="flex items-center gap-2 text-sm">
          <input v-model="form.paid" type="checkbox" >
          <span>{{ $t('pos.paid_now') }}</span>
        </label>

        <dl class="text-sm space-y-1 tnum border-t border-line pt-3">
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.subtotal') }}</dt><dd>{{ f.money(subtotal) }}</dd></div>
          <div class="flex justify-between"><dt class="text-ink-muted">{{ $t('checkout.shipping') }}</dt><dd>{{ f.money(shipping) }}</dd></div>
          <div class="flex justify-between text-lg font-bold"><dt>{{ $t('checkout.total') }}</dt><dd class="text-primary-ink">{{ f.money(Math.max(0, subtotal - (form.discount || 0)) + shipping) }}</dd></div>
        </dl>
        <FormError :message="error" />
        <button type="submit" class="btn-primary min-h-11" :disabled="busy || !lines.length">{{ busy ? $t('common.saving') : $t('pos.create') }}</button>
      </aside>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import CustomerPicker from '../../components/admin/CustomerPicker.vue';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { orderRepository } from '../../infrastructure/api/OrderRepository';
import { customerRepository } from '../../infrastructure/api/CustomerRepository';
import { shippingFee, unitPriceFor, type Courier, type PriceTier, type Product, type ShippingRate } from '../../domain/models/Catalog';
import type { Customer } from '../../domain/models/User';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const router = useRouter();
const f = useFormat();
const rates = ref<ShippingRate[]>([]);
const customer = ref<Customer | null>(null);
const tiers = ref(new Map<number, PriceTier[]>());
// The picked customer's percent off everything (regular customer), same as the server applies.
const memberDiscount = ref<number | null>(null);
const lines = ref<{ product: Product; qty: number }[]>([]);
const form = reactive({ courier: 'pickup' as Courier, recipientName: '', contactPhone: '', shippingAddress: '', discount: 0, staffNote: '', paid: false });
const busy = ref(false);
const error = ref('');

const pieces = computed(() => lines.value.reduce((t, l) => t + (l.qty || 0), 0));
// Preview only: the server prices each line with this customer's steps.
const unit = (line: { product: Product; qty: number }) => unitPriceFor(line.product.standardPrice, tiers.value.get(line.product.productId), line.qty || 1, line.product.promoPrice, memberDiscount.value);
const subtotal = computed(() => lines.value.reduce((t, l) => t + unit(l) * (l.qty || 0), 0));
const shipping = computed(() => {
  const rate = rates.value.find((r) => r.courier === form.courier);
  return rate ? shippingFee(rate, pieces.value) : 0;
});

const add = (product: Product) => {
  const line = lines.value.find((l) => l.product.productId === product.productId);
  if (line) line.qty += 1;
  else lines.value.push({ product, qty: 1 });
};

watch(customer, async (c) => {
  tiers.value = new Map();
  memberDiscount.value = null;
  form.recipientName = c?.fullName || '';
  form.contactPhone = c?.phone || '';
  if (!c) return;
  const pricing = await customerRepository.getCustomerPricing(c.userId);
  tiers.value = new Map(pricing.products.filter((p) => p.tiers.length).map((p) => [p.productId, p.tiers]));
  memberDiscount.value = pricing.discountPercent;
});

onMounted(async () => {
  rates.value = await catalogRepository.getShippingRates();
});

const submit = async () => {
  busy.value = true;
  error.value = '';
  try {
    const order = await orderRepository.createPosOrder({
      customerId: customer.value?.userId,
      items: lines.value.map((l) => ({ productId: l.product.productId, qty: l.qty })),
      courier: form.courier,
      recipientName: form.recipientName || undefined,
      contactPhone: form.contactPhone || undefined,
      shippingAddress: form.shippingAddress || undefined,
      discount: Number(form.discount) || 0,
      staffNote: form.staffNote || undefined,
      paid: form.paid,
    });
    await router.push(`/admin/orders/${order.orderId}`);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};
</script>
