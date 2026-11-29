<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex items-center justify-between gap-2">
      <p class="text-sm text-ink-muted">{{ $t('deal.intro') }}</p>
      <button v-if="authStore.isAdmin" type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('deal.add') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!deals.length" :message="$t('deal.none')" icon="ticket" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('deal.name') }}</th>
              <th>{{ $t('deal.rule') }}</th>
              <th>{{ $t('deal.products') }}</th>
              <th>{{ $t('coupon.period') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in deals" :key="d.dealId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="font-semibold">{{ pick(d.name, d.nameEn) }}</td>
              <td><span class="badge-success">{{ $t('deal.badge', { buy: d.buyQty, free: d.freeQty }) }}</span></td>
              <td class="text-sm max-w-[280px] truncate" :title="d.products.map((p) => p.sku).join(', ')">{{ d.products.map((p) => p.sku).join(', ') }}</td>
              <td class="text-xs tnum whitespace-nowrap text-ink-muted">{{ period(d) }}</td>
              <td><span :class="d.running ? 'badge-success' : 'badge-neutral'">{{ d.running ? $t('deal.running') : d.isActive ? $t('deal.waiting') : $t('deal.off') }}</span></td>
              <td>
                <div v-if="authStore.isAdmin" class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(d)"><AppIcon name="edit" class="h-4 w-4" /></button>
                  <button type="button" :class="['btn-ghost px-2 w-24', d.isActive ? 'text-danger' : '']" @click="toggle(d)">{{ d.isActive ? $t('coupon.switch_off') : $t('coupon.switch_on') }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.name : $t('deal.add')" size="lg">
      <form id="deal-form" class="flex flex-col gap-3" @submit.prevent="save">
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('deal.name') }}</span>
            <input v-model.trim="form.name" class="input-field" maxlength="100" required :placeholder="$t('deal.name_hint')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('billing.plan_name_en') }}</span>
            <input v-model.trim="form.nameEn" class="input-field" maxlength="100">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('deal.buy') }}</span>
            <input v-model.number="form.buyQty" type="number" min="1" max="100" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('deal.free') }}</span>
            <input v-model.number="form.freeQty" type="number" min="1" max="100" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.promo_starts') }}</span>
            <input v-model="form.startsAt" type="datetime-local" class="input-field tnum">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.promo_ends') }}</span>
            <input v-model="form.endsAt" type="datetime-local" class="input-field tnum">
          </label>
        </div>
        <p class="text-sm rounded bg-surface-2 p-2">{{ $t('deal.explain', { buy: form.buyQty || 0, free: form.freeQty || 0 }) }}</p>

        <div class="flex flex-col gap-2">
          <span class="text-sm font-semibold">{{ $t('deal.products') }}</span>
          <ProductPicker @pick="addProduct" />
          <ul class="flex flex-col divide-y divide-line rounded border border-line">
            <li v-for="p in chosen" :key="p.productId" class="flex items-center gap-2 px-3 py-2 text-sm">
              <span class="font-mono text-xs text-ink-subtle w-24 truncate">{{ p.sku }}</span>
              <span class="flex-1 truncate">{{ p.name }}<template v-if="p.color || p.size"> · {{ [p.color, p.size].filter(Boolean).join('/') }}</template></span>
              <span class="tnum">{{ f.money(p.standardPrice) }}</span>
              <button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="chosen = chosen.filter((c) => c.productId !== p.productId)"><AppIcon name="close" class="h-4 w-4" /></button>
            </li>
            <li v-if="!chosen.length" class="px-3 py-2 text-sm text-ink-subtle">{{ $t('deal.pick_products') }}</li>
          </ul>
        </div>
        <label class="flex items-center gap-2 cursor-pointer select-none text-sm font-medium">
          <input v-model="form.isActive" type="checkbox" class="rounded text-primary h-4 w-4">{{ $t('coupon.state_active') }}
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="deal-form" class="btn-primary" :disabled="saving || !chosen.length"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { salesRepository } from '../../infrastructure/api/SalesRepository';
import type { Deal, DealProduct } from '../../domain/models/Sales';
import type { Product } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { getErrorMessage } from '../../utils/errors';
import { fromLocalInput, toLocalInput } from '../../utils/datetimeLocal';

definePageMeta({ layout: 'admin' });

const authStore = useAuthStore();
const dialog = useDialog();
const f = useFormat();
const { pick } = useLocalized();

const deals = ref<Deal[]>([]);
const loading = ref(true);
const error = ref('');

const period = (d: Deal) => (d.startsAt || d.endsAt ? `${d.startsAt ? f.dateTime(d.startsAt) : '…'} – ${d.endsAt ? f.dateTime(d.endsAt) : '…'}` : '—');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    deals.value = await salesRepository.getDeals();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const editorOpen = ref(false);
const editing = ref<Deal | null>(null);
const form = reactive({ name: '', nameEn: '', buyQty: 2, freeQty: 1, startsAt: '', endsAt: '', isActive: true });
const chosen = ref<DealProduct[]>([]);
const saving = ref(false);
const formError = ref('');

const openEditor = (d: Deal | null) => {
  editing.value = d;
  formError.value = '';
  Object.assign(form, d
    ? { name: d.name, nameEn: d.nameEn ?? '', buyQty: d.buyQty, freeQty: d.freeQty, startsAt: toLocalInput(d.startsAt), endsAt: toLocalInput(d.endsAt), isActive: d.isActive }
    : { name: '', nameEn: '', buyQty: 2, freeQty: 1, startsAt: '', endsAt: '', isActive: true });
  chosen.value = d ? [...d.products] : [];
  editorOpen.value = true;
};

const addProduct = (p: Product) => {
  if (chosen.value.some((c) => c.productId === p.productId)) return;
  chosen.value.push({ productId: p.productId, sku: p.sku, name: p.name, nameEn: p.nameEn ?? null, color: p.color ?? null, size: p.size ?? null, imageUrl: p.imageUrl ?? null, standardPrice: p.standardPrice });
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const input = {
      name: form.name, nameEn: form.nameEn || null, buyQty: form.buyQty, freeQty: form.freeQty,
      startsAt: fromLocalInput(form.startsAt), endsAt: fromLocalInput(form.endsAt), isActive: form.isActive,
      productIds: chosen.value.map((c) => c.productId),
    };
    if (editing.value) await salesRepository.updateDeal(editing.value.dealId, input);
    else await salesRepository.createDeal(input);
    editorOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const toggle = async (d: Deal) => {
  try {
    await salesRepository.updateDeal(d.dealId, { isActive: !d.isActive });
    await load();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

onMounted(load);
</script>
