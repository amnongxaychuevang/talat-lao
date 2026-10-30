<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and filters on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap items-center gap-2">
        <SearchInput v-model="input" :placeholder="$t('product.search_placeholder')" @input="onInput" @clear="clear" />
        <select v-model="categoryId" class="input-field w-auto" :aria-label="$t('product.category')" @change="reload">
          <option :value="undefined">{{ $t('shop.all_categories') }}</option>
          <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
        </select>
        <label class="flex items-center gap-2 text-sm"><input v-model="includeInactive" type="checkbox" @change="reload" >{{ $t('product.show_hidden') }}</label>
        <label class="flex items-center gap-2 text-sm"><input v-model="lowStockOnly" type="checkbox" @change="reload" >{{ $t('product.low_stock_only') }}</label>
      </div>
      <button type="button" class="btn-primary self-start sm:self-auto" @click="openCreate"><AppIcon name="plus" class="h-4 w-4" />{{ $t('product.add') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !products.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!products.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('shop.no_products') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th class="w-14" />
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th>{{ $t('product.color') }}</th>
              <th>{{ $t('product.size') }}</th>
              <th>{{ $t('product.category') }}</th>
              <th class="text-right">{{ $t('product.price') }}</th>
              <th>{{ $t('product.promo_title') }}</th>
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
            <tr v-for="(p, i) in products" :key="p.productId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td>
                <div class="w-10 h-10 rounded bg-surface-2 overflow-hidden flex items-center justify-center">
                  <img v-if="media(p.imageUrl)" :src="media(p.imageUrl)!" :alt="p.name" class="w-full h-full object-cover" >
                  <AppIcon v-else name="image" class="h-4 w-4 text-ink-subtle" />
                </div>
              </td>
              <td class="font-mono text-xs">{{ p.sku }}</td>
              <td class="font-medium">{{ p.name }}</td>
              <td :class="p.color ? '' : 'text-ink-subtle'">{{ p.color || '—' }}</td>
              <td :class="p.size ? '' : 'text-ink-subtle'">{{ p.size || '—' }}</td>
              <td class="text-ink-muted">{{ p.category ?? '—' }}</td>
              <td class="text-right tnum">{{ f.money(p.standardPrice) }}</td>
              <td>
                <span v-if="promoState(p)" :class="promoState(p)!.tone">{{ promoState(p)!.text }}</span>
                <span v-else class="text-ink-subtle">—</span>
              </td>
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
        <label class="flex flex-col gap-1.5 sm:col-span-2">
          <span class="text-sm font-semibold">{{ $t('product.description') }}</span>
          <textarea v-model="form.description" rows="4" class="input-field" maxlength="5000" :placeholder="$t('product.description_hint')" :disabled="lockOthers" />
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
          <!-- Promotion: price for a time; ends by itself -->
          <fieldset class="sm:col-span-2 rounded border border-line p-3 grid gap-3 sm:grid-cols-3">
            <legend class="px-1 text-sm font-semibold">🏷️ {{ $t('product.promo_title') }}</legend>
            <!-- Price in kip or percent off: either one fills the other, so "20" cannot be mistaken for ₭20 -->
            <div class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_price') }}</span>
              <div class="flex items-center gap-2">
                <input v-model.number="form.promoPrice" type="number" min="0" step="0.01" class="input-field tnum min-w-0" :placeholder="$t('product.promo_none')" :aria-label="$t('product.promo_price')" >
                <input v-model="promoPercent" type="number" step="1" class="input-field tnum w-20 shrink-0" placeholder="%" :aria-label="$t('product.promo_percent')" >
                <span class="text-sm font-semibold shrink-0">%</span>
              </div>
              <span v-if="hasPromoPrice" class="text-xs tnum text-ink-muted">{{ f.money(form.standardPrice) }} → <strong class="text-danger">{{ f.money(Number(form.promoPrice)) }}</strong></span>
              <span v-if="belowCost" class="text-xs font-semibold text-danger">⚠️ {{ $t('product.promo_below_cost', { cost: f.money(form.costPrice) }) }}</span>
            </div>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_starts') }}</span>
              <input v-model="form.promoStartsAt" type="datetime-local" class="input-field tnum" :disabled="!hasPromoPrice" >
              <span class="text-xs text-ink-subtle">{{ $t('product.promo_starts_hint') }}</span>
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_ends') }}</span>
              <input v-model="form.promoEndsAt" type="datetime-local" class="input-field tnum" :required="hasPromoPrice" :disabled="!hasPromoPrice" >
            </label>
            <div class="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs text-ink-subtle">{{ $t('product.promo_hint') }}</span>
              <button v-if="hasPromoPrice" type="button" class="btn-ghost px-2 text-danger text-xs" @click="clearPromo">{{ $t('product.promo_clear') }}</button>
            </div>
          </fieldset>
          <label class="flex flex-col gap-1.5 sm:col-span-2">
            <span class="text-sm font-semibold">{{ $t('product.image') }}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="input-field" @change="pickImage" >
          </label>
          <!-- Extra photos for the product page (saved straight away, not with the form) -->
          <div v-if="editing" class="sm:col-span-2 flex flex-col gap-2">
            <span class="text-sm font-semibold">{{ $t('product.gallery') }} <span class="font-normal text-ink-subtle tnum">({{ photos.length }}/{{ MAX_PHOTOS }})</span></span>
            <div class="flex flex-wrap gap-2">
              <div v-for="p in photos" :key="p.imageId!" class="relative w-20 h-20 rounded border border-line overflow-hidden bg-surface-2">
                <img :src="media(p.url)!" alt="" class="w-full h-full object-cover">
                <button type="button" class="absolute top-1 right-1 w-6 h-6 rounded-full bg-danger text-white flex items-center justify-center" :aria-label="$t('common.delete')" @click="removePhoto(p.imageId!)">
                  <AppIcon name="close" class="h-3.5 w-3.5" />
                </button>
              </div>
              <label v-if="photos.length < MAX_PHOTOS" :class="['w-20 h-20 rounded border-2 border-dashed border-line-strong flex flex-col items-center justify-center text-xs text-ink-muted cursor-pointer hover:border-primary', uploadingPhotos ? 'opacity-50 pointer-events-none' : '']">
                <AppIcon name="plus" class="h-5 w-5" />{{ uploadingPhotos ? $t('common.saving') : $t('product.gallery_add') }}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only" @change="addPhotos" >
              </label>
            </div>
            <span class="text-xs text-ink-subtle">{{ $t('product.gallery_hint') }}</span>
          </div>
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
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { percentOff, type Category, type Product, type ProductInput, type ProductPhoto } from '../../domain/models/Catalog';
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
const limit = ref(20);
const categoryId = ref<number | undefined>(undefined);
const includeInactive = ref(false);
// ?lowStock=1 comes from the dashboard's low stock list.
const lowStockOnly = ref(useRoute().query.lowStock === '1');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getProducts({ search: search.value, categoryId: categoryId.value, includeInactive: includeInactive.value || undefined, lowStock: lowStockOnly.value || undefined, page: page.value, limit: limit.value });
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
const empty = () => ({
  sku: '', name: '', categoryId: null as number | null, color: '', size: '', description: '', standardPrice: 0, costPrice: 0, stockQty: 0, isActive: true,
  // Promotion; '' = none. Dates are datetime-local values in the admin's own clock.
  promoPrice: '' as number | '', promoStartsAt: '', promoEndsAt: '',
});
const form = reactive(empty());
const hasPromoPrice = computed(() => form.promoPrice !== '' && form.promoPrice !== null);
// Percent off and the promotion price are two views of one value; typing a percent sets a whole-kip price.
const promoPercent = computed<number | ''>({
  get: () => (hasPromoPrice.value && form.standardPrice ? percentOff(form.standardPrice, Number(form.promoPrice)) || '' : ''),
  set: (value) => {
    const pct = Number(value);
    form.promoPrice = value === '' || !(pct > 0 && pct < 100) ? '' : Math.round((form.standardPrice * (100 - pct)) / 100);
  },
});
// Selling under cost is allowed (clearance) but must be a choice, not a typo.
const belowCost = computed(() => hasPromoPrice.value && form.costPrice > 0 && Number(form.promoPrice) < form.costPrice);
const clearPromo = () => Object.assign(form, { promoPrice: '', promoStartsAt: '', promoEndsAt: '' });

// <input type="datetime-local"> works in local time without a zone; the API takes ISO (UTC).
const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);

// "Promo −20% until …" / "starts …" / "ended" next to the price in the list.
const promoState = (p: Product) => {
  // Admin gets the promotion as saved; staff only see one that is running.
  const promo = p.promo ?? (p.promoPrice != null ? { price: p.promoPrice, startsAt: null, endsAt: p.promoEndsAt } : null);
  if (!promo || promo.price == null || !promo.endsAt) return null;
  const now = Date.now();
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) return { tone: 'badge-info', text: t('product.promo_scheduled', { date: f.dateTime(promo.startsAt) }) };
  if (new Date(promo.endsAt).getTime() <= now) return { tone: 'badge-neutral', text: t('product.promo_ended') };
  return { tone: 'badge-warning', text: t('product.promo_running', { percent: percentOff(p.standardPrice, promo.price), date: f.dateTime(promo.endsAt) }) };
};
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
    promoPrice: p.promo?.price ?? '', promoStartsAt: toLocalInput(p.promo?.startsAt), promoEndsAt: toLocalInput(p.promo?.endsAt),
    description: p.description ?? '',
  });
  image.value = null;
  formError.value = '';
  if (authStore.isAdmin) void loadPhotos(p.productId);
  modalOpen.value = true;
};

// ── Extra photos (product page) ──
const MAX_PHOTOS = 8;
const photos = ref<ProductPhoto[]>([]);
const uploadingPhotos = ref(false);
const loadPhotos = async (productId: number) => {
  photos.value = [];
  try {
    const { group } = await catalogRepository.getProductFamily(productId);
    photos.value = group.images.filter((p) => p.productId === productId && p.imageId !== null);
  } catch {
    // The editor still works without the photo strip.
  }
};
const addPhotos = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])].slice(0, MAX_PHOTOS - photos.value.length);
  if (!editing.value || !files.length) return;
  uploadingPhotos.value = true;
  try {
    // One at a time: each answer is the product's photos as they are now.
    for (const file of files) photos.value = await catalogRepository.addProductPhoto(editing.value.productId, file);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    uploadingPhotos.value = false;
    input.value = '';
  }
};
const removePhoto = async (imageId: number) => {
  if (!editing.value) return;
  try {
    photos.value = await catalogRepository.deleteProductPhoto(editing.value.productId, imageId);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

const pickImage = (e: Event) => { image.value = (e.target as HTMLInputElement).files?.[0] ?? null; };

const save = async () => {
  if (authStore.isAdmin && belowCost.value) {
    const sure = await dialog.confirm({
      message: t('product.promo_below_cost_confirm', { price: f.money(Number(form.promoPrice)), cost: f.money(form.costPrice) }),
      tone: 'danger',
    });
    if (!sure) return;
  }
  saving.value = true;
  formError.value = '';
  try {
    let input: ProductInput;
    if (lockOthers.value) input = { name: form.name };
    else {
      input = {
        sku: form.sku, name: form.name, categoryId: form.categoryId, color: form.color, size: form.size,
        description: form.description.trim() || null, standardPrice: form.standardPrice, isActive: form.isActive,
      };
      if (authStore.isAdmin) {
        Object.assign(input, { costPrice: form.costPrice, stockQty: form.stockQty });
        if (hasPromoPrice.value) {
          Object.assign(input, { promoPrice: Number(form.promoPrice), promoStartsAt: fromLocalInput(form.promoStartsAt), promoEndsAt: fromLocalInput(form.promoEndsAt) });
        } else if (editing.value?.promo?.price != null) {
          input.promoPrice = null; // was on promotion, now cleared
        }
      }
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
