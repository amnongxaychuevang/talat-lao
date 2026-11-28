<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search on the left; add on the right (same layout as the orders page) -->
    <div class="flex items-center justify-between gap-2">
      <SearchInput v-model="search" class="min-w-0 flex-1 sm:max-w-xs" :placeholder="$t('coupon.search_placeholder')" @clear="search = ''" />
      <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('coupon.add') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!filtered.length" :message="$t('coupon.none')" icon="tag" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('coupon.code') }}</th>
              <th class="text-right">{{ $t('coupon.value') }}</th>
              <th class="text-right">{{ $t('coupon.min_subtotal') }}</th>
              <th>{{ $t('coupon.period') }}</th>
              <th class="text-right">{{ $t('coupon.uses') }}</th>
              <th>{{ $t('common.note') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(c, i) in filtered" :key="c.couponId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td>
                <span class="font-mono font-semibold">{{ c.code }}</span>
                <span v-if="limitsLabel(c)" class="block text-[11px] text-ink-subtle">{{ limitsLabel(c) }}</span>
              </td>
              <td class="text-right tnum font-semibold">{{ valueLabel(c) }}</td>
              <td class="text-right tnum" :class="c.minSubtotal ? '' : 'text-ink-subtle'">{{ c.minSubtotal ? f.money(c.minSubtotal) : '—' }}</td>
              <td class="text-xs tnum whitespace-nowrap text-ink-muted">{{ periodLabel(c) }}</td>
              <td class="text-right tnum">{{ c.usedCount }}<span class="text-ink-subtle">/{{ c.maxUses ?? '∞' }}</span></td>
              <td class="max-w-[200px] truncate" :class="c.note ? '' : 'text-ink-subtle'" :title="c.note || undefined">{{ c.note || '—' }}</td>
              <td><span :class="state(c).tone">{{ $t(`coupon.state_${state(c).key}`) }}</span></td>
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(c)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  <button type="button" :class="['btn-ghost px-2 w-24', c.isActive ? 'text-danger' : '']" @click="toggle(c)">{{ c.isActive ? $t('coupon.switch_off') : $t('coupon.switch_on') }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.code : $t('coupon.add')" size="lg">
      <form id="coupon-form" class="flex flex-col gap-3.5" @submit.prevent="save">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('coupon.code') }}</span>
            <!-- New coupon: empty is fine, the server makes a code up -->
            <input
              v-model.trim="form.code"
              class="input-field font-mono uppercase placeholder:font-sans placeholder:normal-case"
              :required="!!editing"
              minlength="3"
              maxlength="40"
              pattern="[A-Za-z0-9_\-]+"
              :placeholder="editing ? 'KHAIDEE10' : $t('coupon.code_auto')"
            >
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('coupon.category_only') }}</span>
            <select v-model="form.categoryId" class="input-field">
              <option :value="null">{{ $t('coupon.all_goods') }}</option>
              <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
            </select>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('coupon.type') }}</span>
            <select v-model="form.type" class="input-field">
              <option v-for="tp in COUPON_TYPES" :key="tp" :value="tp">{{ $t(`coupon.type_${tp}`) }}</option>
            </select>
          </label>
          <label v-if="form.type !== 'free_shipping'" class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-semibold">{{ form.type === 'percent' ? $t('coupon.value_percent') : $t('coupon.value_amount') }}</span>
              <span v-if="form.value" class="text-xs font-bold text-primary tnum">{{ form.type === 'percent' ? `${form.value}%` : f.money(form.value) }}</span>
            </div>
            <input v-model.number="form.value" type="number" min="0.01" :max="form.type === 'percent' ? 100 : undefined" step="0.01" class="input-field tnum" required >
          </label>
          <p v-else class="self-end pb-2 text-sm text-ink-muted">{{ $t('coupon.free_shipping_hint') }}</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label v-if="form.type === 'percent'" class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-semibold">{{ $t('coupon.max_discount') }}</span>
              <span v-if="form.maxDiscount" class="text-xs font-semibold text-ink-muted tnum">{{ f.money(Number(form.maxDiscount)) }}</span>
            </div>
            <input v-model="form.maxDiscount" type="number" min="0" step="0.01" class="input-field tnum" :placeholder="$t('coupon.no_limit')" >
          </label>
          <label :class="['flex flex-col gap-1.5', form.type !== 'percent' ? 'sm:col-span-2' : '']">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-semibold">{{ $t('coupon.min_subtotal') }}</span>
              <span v-if="form.minSubtotal" class="text-xs font-semibold text-ink-muted tnum">{{ f.money(form.minSubtotal) }}</span>
            </div>
            <input v-model.number="form.minSubtotal" type="number" min="0" step="0.01" class="input-field tnum" >
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.promo_starts') }}</span>
            <input v-model="form.startsAt" type="datetime-local" class="input-field tnum" >
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.promo_ends') }}</span>
            <input v-model="form.endsAt" type="datetime-local" class="input-field tnum" >
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('coupon.max_uses') }}</span>
            <input v-model="form.maxUses" type="number" min="1" step="1" class="input-field tnum" :placeholder="$t('coupon.no_limit')" >
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('coupon.per_customer') }}</span>
            <input v-model="form.maxUsesPerCustomer" type="number" min="1" step="1" class="input-field tnum" :placeholder="$t('coupon.no_limit')" >
          </label>
        </div>

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <input v-model.trim="form.note" class="input-field" maxlength="255" :placeholder="$t('coupon.note_hint')" >
        </label>

        <div class="flex flex-wrap items-center gap-6 rounded-lg border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm">
          <label class="flex items-center gap-2 cursor-pointer select-none font-medium">
            <input v-model="form.firstOrderOnly" type="checkbox" class="rounded text-primary focus:ring-primary h-4 w-4" >
            <span>{{ $t('coupon.first_order_only') }}</span>
          </label>
          <label class="flex items-center gap-2 cursor-pointer select-none font-medium">
            <input v-model="form.isActive" type="checkbox" class="rounded text-primary focus:ring-primary h-4 w-4" >
            <span>{{ $t('coupon.state_active') }}</span>
          </label>
        </div>

        <p class="text-xs text-ink-subtle">{{ $t('coupon.hint') }}</p>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="coupon-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { couponRepository } from '../../infrastructure/api/CouponRepository';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { Category } from '../../domain/models/Catalog';
import { COUPON_TYPES, type Coupon, type CouponInput, type CouponType } from '../../domain/models/Coupon';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { fromLocalInput, toLocalInput } from '../../utils/datetimeLocal';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();

const coupons = ref<Coupon[]>([]);
const search = ref('');
const loading = ref(false);
const error = ref('');

// A short list: filter it here rather than asking the server.
const filtered = computed(() => {
  const q = search.value.trim().toUpperCase();
  return q ? coupons.value.filter((c) => c.code.includes(q) || (c.note ?? '').toUpperCase().includes(q)) : coupons.value;
});

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    coupons.value = await couponRepository.getCoupons();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const valueLabel = (c: Coupon) => {
  if (c.type === 'free_shipping') return t('coupon.type_free_shipping');
  if (c.type === 'amount') return `−${f.money(c.value)}`;
  return c.maxDiscount ? `−${c.value}% (${t('coupon.up_to', { amount: f.money(c.maxDiscount) })})` : `−${c.value}%`;
};
const periodLabel = (c: Coupon) => {
  if (!c.startsAt && !c.endsAt) return t('coupon.always');
  return `${c.startsAt ? f.dateTime(c.startsAt) : '…'} → ${c.endsAt ? f.dateTime(c.endsAt) : '…'}`;
};
// The extra limits in one short line under the code.
const categories = ref<Category[]>([]);
const limitsLabel = (c: Coupon) => [
  c.categoryId ? categories.value.find((x) => x.categoryId === c.categoryId)?.name : null,
  c.maxUsesPerCustomer ? t('coupon.per_customer_short', { count: c.maxUsesPerCustomer }) : null,
  c.firstOrderOnly ? t('coupon.first_order_short') : null,
].filter(Boolean).join(' · ');

// Same order as the server's checks: switched off, not yet, ended, used up, otherwise usable.
const state = (c: Coupon) => {
  const now = Date.now();
  if (!c.isActive) return { key: 'off', tone: 'badge-neutral' };
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { key: 'scheduled', tone: 'badge-info' };
  if (c.endsAt && new Date(c.endsAt).getTime() <= now) return { key: 'expired', tone: 'badge-neutral' };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { key: 'used_up', tone: 'badge-warning' };
  return { key: 'active', tone: 'badge-success' };
};

// ── Create / edit ──
const editorOpen = ref(false);
const editing = ref<Coupon | null>(null);
const saving = ref(false);
const formError = ref('');
const empty = () => ({
  code: '', type: 'percent' as CouponType, value: 10, maxDiscount: '' as number | string, minSubtotal: 0,
  startsAt: '', endsAt: '', maxUses: '' as number | string, note: '', isActive: true,
  maxUsesPerCustomer: '' as number | string, firstOrderOnly: false, categoryId: null as number | null,
});
const form = reactive(empty());

const openEditor = (c: Coupon | null) => {
  editing.value = c;
  Object.assign(form, c ? {
    code: c.code, type: c.type, value: c.value, maxDiscount: c.maxDiscount ?? '', minSubtotal: c.minSubtotal,
    startsAt: toLocalInput(c.startsAt), endsAt: toLocalInput(c.endsAt), maxUses: c.maxUses ?? '', note: c.note ?? '', isActive: c.isActive,
    maxUsesPerCustomer: c.maxUsesPerCustomer ?? '', firstOrderOnly: c.firstOrderOnly, categoryId: c.categoryId,
  } : empty());
  formError.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const optional = (v: number | string) => (v === '' || v === null ? null : Number(v));
    const input: CouponInput = {
      code: form.code, type: form.type, value: form.type === 'free_shipping' ? 0 : Number(form.value),
      maxDiscount: form.type === 'percent' ? optional(form.maxDiscount) : null,
      minSubtotal: Number(form.minSubtotal) || 0,
      startsAt: fromLocalInput(form.startsAt), endsAt: fromLocalInput(form.endsAt),
      maxUses: optional(form.maxUses), note: form.note || null, isActive: form.isActive,
      maxUsesPerCustomer: optional(form.maxUsesPerCustomer), firstOrderOnly: form.firstOrderOnly, categoryId: form.categoryId,
    };
    if (editing.value) await couponRepository.updateCoupon(editing.value.couponId, input);
    else await couponRepository.createCoupon(input);
    editorOpen.value = false;
    void dialog.success(t('common.saved'));
    void load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const toggle = async (c: Coupon) => {
  try {
    Object.assign(c, await couponRepository.updateCoupon(c.couponId, { isActive: !c.isActive }));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

onMounted(() => {
  void load();
  catalogRepository.getCategories(true).then((list) => { categories.value = list; }).catch(() => undefined);
});

// Live: someone else changed this page's data.
onLiveWork(['coupon'], () => void load());
onOrderActivity(() => void load());
</script>
