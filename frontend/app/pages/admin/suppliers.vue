<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('supplier.search')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <label
            :class="[
              'inline-flex items-center gap-2 h-9 px-3 rounded border text-sm cursor-pointer select-none shrink-0 whitespace-nowrap transition-colors',
              showAll ? 'bg-primary-soft border-primary text-primary-ink font-semibold' : 'bg-surface border-line-strong text-ink-muted hover:bg-surface-2 hover:text-ink'
            ]"
          >
            <input v-model="showAll" type="checkbox" class="sr-only" @change="load">
            <span :class="['w-7 h-4 rounded-full p-0.5 transition-colors flex items-center', showAll ? 'bg-primary' : 'bg-line-strong']">
              <span :class="['w-3 h-3 rounded-full bg-white shadow-xs transition-transform', showAll ? 'translate-x-3' : 'translate-x-0']" />
            </span>
            <span>{{ $t('supplier.show_inactive') }}</span>
          </label>
          <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap ml-auto" @click="open(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('supplier.add') }}</button>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" icon="truck" :message="$t('supplier.none')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('supplier.name') }}</th>
              <th>{{ $t('supplier.contact') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th class="text-right">{{ $t('supplier.orders') }}</th>
              <th class="text-right">{{ $t('supplier.receipts') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="w-24 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, i) in rows" :key="s.supplierId" :class="s.isActive ? '' : 'opacity-60'">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="font-semibold">{{ s.name }}<span v-if="s.address" class="block text-xs font-normal text-ink-subtle max-w-xs truncate">{{ s.address }}</span></td>
              <td :class="s.contactName ? '' : 'text-ink-subtle'">{{ s.contactName || '—' }}</td>
              <td class="tnum">
                <a v-if="s.phone" :href="`https://wa.me/${whatsappNumber(s.phone)}`" target="_blank" rel="noopener noreferrer" class="text-primary-ink hover:underline">{{ s.phone }}</a>
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td class="text-right tnum"><NuxtLink :to="{ path: '/admin/purchase-orders', query: { supplier: s.supplierId } }" class="hover:text-primary-ink">{{ s.purchaseOrders ?? 0 }}</NuxtLink></td>
              <td class="text-right tnum">{{ s.stockImports ?? 0 }}</td>
              <td><span :class="s.isActive ? 'badge-success' : 'badge-neutral'">{{ s.isActive ? $t('supplier.active') : $t('supplier.inactive') }}</span></td>
              <td class="text-right"><button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="open(s)"><AppIcon name="edit" class="h-4 w-4" /></button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal :open="editorOpen" :title="editing ? editing.name : $t('supplier.add')" @update:open="editorOpen = $event">
      <form id="supplier-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('supplier.name') }}</span>
          <input v-model.trim="form.name" class="input-field" required maxlength="150">
        </label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('supplier.contact') }}</span>
            <input v-model.trim="form.contactName" class="input-field" maxlength="150">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
            <PhoneInput v-model="form.phone" />
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('checkout.email') }}</span>
          <input v-model.trim="form.email" type="email" class="input-field" maxlength="150">
        </label>
        <AddressFields :model-value="addr" :required="false" />
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <input v-model.trim="form.note" class="input-field" maxlength="500" :placeholder="$t('supplier.note_hint')">
        </label>
        <label class="flex items-center gap-2 text-sm"><input v-model="form.isActive" type="checkbox">{{ $t('supplier.active') }}</label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="supplier-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import AddressFields from '../../components/shop/AddressFields.vue';
import { emptyAddress, formatAddress } from '../../domain/models/Address';
import { purchasingRepository } from '../../infrastructure/api/PurchasingRepository';
import type { Supplier } from '../../domain/models/Purchasing';
import { whatsappNumber } from '../../domain/models/Order';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const rows = ref<Supplier[]>([]);
const loading = ref(false);
const error = ref('');
const showAll = ref(false);
const editorOpen = ref(false);
const editing = ref<Supplier | null>(null);
const form = reactive({ name: '', contactName: '', phone: '', email: '', address: '', note: '', isActive: true });
const addr = reactive(emptyAddress());
const saving = ref(false);
const formError = ref('');

const parseAddressString = (raw?: string | null) => {
  const s = (raw ?? '').trim();
  if (!s) return emptyAddress();
  const vMatch = s.match(/ບ້ານ([^\s,]+)/);
  const dMatch = s.match(/ເມືອງ([^\s,]+)/);
  const pMatch = s.match(/(?:ແຂວງ|ນະຄອນຫຼວງ)([^\s,]+)/);
  if (vMatch || dMatch || pMatch) {
    return {
      detail: '',
      village: vMatch?.[1] ?? '',
      district: dMatch?.[1] ?? '',
      province: pMatch ? (s.includes('ນະຄອນຫຼວງ') ? `ນະຄອນຫຼວງ${pMatch[1]}` : pMatch[1]!) : '',
    };
  }
  const parts = s.split(',').map((x) => x.trim()).filter(Boolean);
  if (parts.length === 3) {
    return { detail: '', village: parts[0]!, district: parts[1]!, province: parts[2]! };
  }
  return { detail: '', village: s, district: '', province: '' };
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    rows.value = await purchasingRepository.getSuppliers({ search: search.value, all: showAll.value });
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const { input, search, onInput, clear } = useSearch(() => void load());

const open = (s: Supplier | null) => {
  editing.value = s;
  Object.assign(form, {
    name: s?.name ?? '', contactName: s?.contactName ?? '', phone: s?.phone ?? '', email: s?.email ?? '',
    address: s?.address ?? '', note: s?.note ?? '', isActive: s?.isActive ?? true,
  });
  Object.assign(addr, parseAddressString(s?.address));
  formError.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    form.address = formatAddress(addr);
    if (editing.value) await purchasingRepository.updateSupplier(editing.value.supplierId, { ...form });
    else await purchasingRepository.createSupplier({ ...form });
    editorOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

onMounted(load);
onLiveWork(['supplier'], () => void load());
</script>
