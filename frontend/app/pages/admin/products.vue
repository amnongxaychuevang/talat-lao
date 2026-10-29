<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.products')" :subtitle="authStore.isAdmin ? $t('product.subtitle_admin') : $t('product.subtitle_employee')">
      <SearchInput v-model="input" :placeholder="$t('product.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="categoryId" class="input-field w-auto" :aria-label="$t('product.category')" @change="reload">
        <option :value="undefined">{{ $t('shop.all_categories') }}</option>
        <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
      </select>
      <label class="flex items-center gap-2 text-sm"><input v-model="includeInactive" type="checkbox" @change="reload" >{{ $t('product.show_hidden') }}</label>
      <button type="button" class="btn-primary" @click="openCreate"><AppIcon name="plus" class="h-4 w-4" />{{ $t('product.add') }}</button>
    </PageHeader>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !products.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!products.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('shop.no_products') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-14" />
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th>{{ $t('product.category') }}</th>
              <th class="text-right">{{ $t('product.price') }}</th>
              <th class="text-right">{{ $t('product.stock') }}</th>
              <template v-if="authStore.isAdmin">
                <th class="text-right">{{ $t('product.cost') }}</th>
                <th class="text-right">{{ $t('report.stock_value') }}</th>
              </template>
              <th>{{ $t('product.status') }}</th>
              <th class="w-24" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in products" :key="p.productId">
              <td>
                <div class="w-10 h-10 rounded bg-surface-2 overflow-hidden flex items-center justify-center">
                  <img v-if="media(p.imageUrl)" :src="media(p.imageUrl)!" :alt="p.name" class="w-full h-full object-cover" >
                  <AppIcon v-else name="image" class="h-4 w-4 text-ink-subtle" />
                </div>
              </td>
              <td class="font-mono text-xs">{{ p.sku }}</td>
              <td>
                <span class="block font-medium">{{ p.name }}</span>
                <span v-if="p.color || p.size" class="block text-xs text-ink-subtle">{{ [p.color, p.size].filter(Boolean).join(' · ') }}</span>
              </td>
              <td class="text-sm text-ink-muted">{{ p.category ?? '—' }}</td>
              <td class="text-right tnum">{{ f.money(p.standardPrice) }}</td>
              <td :class="['text-right tnum font-semibold', (p.stockQty ?? 0) <= 0 ? 'text-danger' : (p.stockQty ?? 0) <= 5 ? 'text-warning' : '']">{{ f.number(p.stockQty) }}</td>
              <template v-if="authStore.isAdmin">
                <td class="text-right tnum text-ink-muted">{{ f.money(p.costPrice) }}</td>
                <td class="text-right tnum">{{ f.money(p.stockValue) }}</td>
              </template>
              <td><span :class="p.isActive ? 'badge-success' : 'badge-neutral'">{{ p.isActive ? $t('product.on_sale') : $t('product.hidden') }}</span></td>
              <td class="text-right whitespace-nowrap">
                <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEdit(p)"><AppIcon name="edit" class="h-4 w-4" /></button>
                <button v-if="authStore.isAdmin" type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(p)"><AppIcon name="trash" class="h-4 w-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="(n) => (limit = n)" />
    </section>

    <AppModal v-model:open="modalOpen" :title="editing ? $t('product.edit') : $t('product.add')" :subtitle="editing?.sku" size="lg">
      <form id="product-form" class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
        <p v-if="editing && !authStore.isAdmin" class="sm:col-span-2 rounded border border-warning-line bg-warning-soft px-3 py-2 text-sm text-warning">{{ $t('product.employee_rename_only') }}</p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.sku') }}</span>
          <input v-model.trim="form.sku" class="input-field font-mono" required maxlength="60" :disabled="lockOthers" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.name') }}</span>
          <input v-model.trim="form.name" class="input-field" required maxlength="200" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.category') }}</span>
          <select v-model="form.categoryId" class="input-field" :disabled="lockOthers">
            <option :value="null">—</option>
            <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.price') }}</span>
          <input v-model.number="form.standardPrice" type="number" min="0" step="0.01" class="input-field tnum" required :disabled="lockOthers" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.color') }}</span>
          <input v-model.trim="form.color" class="input-field" maxlength="50" :disabled="lockOthers" >
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('product.size') }}</span>
          <input v-model.trim="form.size" class="input-field" maxlength="50" :disabled="lockOthers" >
        </label>
        <template v-if="authStore.isAdmin">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.cost') }}</span>
            <input v-model.number="form.costPrice" type="number" min="0" step="0.01" class="input-field tnum" >
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.stock') }}</span>
            <input v-model.number="form.stockQty" type="number" min="0" class="input-field tnum" >
            <span class="text-xs text-ink-subtle">{{ $t('product.stock_hint') }}</span>
          </label>
          <label class="flex flex-col gap-1.5 sm:col-span-2">
            <span class="text-sm font-semibold">{{ $t('product.image') }}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field" @change="pickImage" >
          </label>
        </template>
        <p v-else-if="!editing" class="sm:col-span-2 text-xs text-ink-subtle">{{ $t('product.employee_create_hint') }}</p>
        <label v-if="!lockOthers" class="flex items-center gap-2 text-sm sm:col-span-2"><input v-model="form.isActive" type="checkbox" >{{ $t('product.on_sale') }}</label>
        <p v-if="formError" role="alert" class="sm:col-span-2 text-sm text-danger">{{ formError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="modalOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="product-form" class="btn-primary" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { Category, Product, ProductInput } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const media = useMediaUrl();

const products = ref<Product[]>([]);
const categories = ref<Category[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(25);
const categoryId = ref<number | undefined>(undefined);
const includeInactive = ref(false);
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getProducts({ search: search.value, categoryId: categoryId.value, includeInactive: includeInactive.value || undefined, page: page.value, limit: limit.value });
    products.value = res.products;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const { input, search, onInput, clear } = useSearch(reload);
const goTo = (p: number) => { page.value = p; void load(); };
watch(limit, reload);

// ── Create / edit ──
const modalOpen = ref(false);
const editing = ref<Product | null>(null);
const saving = ref(false);
const formError = ref('');
const image = ref<File | null>(null);
const empty = () => ({ sku: '', name: '', categoryId: null as number | null, color: '', size: '', standardPrice: 0, costPrice: 0, stockQty: 0, isActive: true });
const form = reactive(empty());
// Employees may rename an existing product, nothing else.
const lockOthers = computed(() => !!editing.value && !authStore.isAdmin);

const openCreate = () => {
  editing.value = null;
  Object.assign(form, empty());
  image.value = null;
  formError.value = '';
  modalOpen.value = true;
};

const openEdit = (p: Product) => {
  editing.value = p;
  Object.assign(form, {
    sku: p.sku, name: p.name, categoryId: p.categoryId, color: p.color ?? '', size: p.size ?? '',
    standardPrice: p.standardPrice, costPrice: p.costPrice ?? 0, stockQty: p.stockQty ?? 0, isActive: p.isActive,
  });
  image.value = null;
  formError.value = '';
  modalOpen.value = true;
};

const pickImage = (e: Event) => { image.value = (e.target as HTMLInputElement).files?.[0] ?? null; };

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    let input: ProductInput;
    if (lockOthers.value) input = { name: form.name };
    else {
      input = { sku: form.sku, name: form.name, categoryId: form.categoryId, color: form.color, size: form.size, standardPrice: form.standardPrice, isActive: form.isActive };
      if (authStore.isAdmin) Object.assign(input, { costPrice: form.costPrice, stockQty: form.stockQty });
    }
    let product = editing.value
      ? await catalogRepository.updateProduct(editing.value.productId, input)
      : await catalogRepository.createProduct(input);
    if (image.value && authStore.isAdmin) product = await catalogRepository.uploadProductImage(product.productId, image.value);
    modalOpen.value = false;
    void load();
    void dialog.success(t('common.saved'));
    return product;
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const remove = async (p: Product) => {
  const ok = await dialog.confirm({
    message: t('product.delete_confirm', { name: p.name }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => catalogRepository.deleteProduct(p.productId),
  });
  if (ok) void load();
};

onMounted(async () => {
  void load();
  categories.value = await catalogRepository.getCategories(true);
});
</script>
