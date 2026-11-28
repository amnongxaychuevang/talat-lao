<template>
  <div class="max-w-4xl flex flex-col gap-5 page-enter">
    <div class="flex items-center justify-between gap-2">
      <SearchInput v-model="search" class="min-w-0 flex-1 sm:max-w-xs" :placeholder="$t('category.search_placeholder')" @clear="search = ''" />
      <button type="submit" form="category-form" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" :disabled="saving"><AppIcon name="plus" class="h-4 w-4" />{{ $t('common.add') }}</button>
    </div>

    <form id="category-form" class="panel p-4 grid grid-cols-1 sm:grid-cols-2 gap-3" @submit.prevent="create">
      <label class="flex flex-col gap-1.5 min-w-0">
        <span class="text-sm font-semibold">{{ $t('category.label_lo') }}</span>
        <input v-model.trim="newName" class="input-field min-w-0" required maxlength="100" :placeholder="$t('category.label_lo')" >
      </label>
      <label class="flex flex-col gap-1.5 min-w-0">
        <span class="text-sm font-semibold">{{ $t('category.label_en') }}</span>
        <input v-model.trim="newNameEn" class="input-field min-w-0" maxlength="100" lang="en" :placeholder="$t('category.label_en')" >
      </label>
    </form>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <EmptyState v-else-if="!filtered.length" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th class="whitespace-nowrap">{{ $t('category.name_lo') }}</th>
              <th class="whitespace-nowrap">{{ $t('category.name_en') }}</th>
              <th class="w-28 text-right whitespace-nowrap">{{ $t('category.sort') }}</th>
              <th class="w-28 whitespace-nowrap">{{ $t('product.status') }}</th>
              <th class="w-28 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(c, i) in filtered" :key="c.categoryId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td><input v-model.trim="c.name" class="input-field !w-48" maxlength="100" @change="update(c, { name: c.name })" ></td>
              <td><input v-model.trim="c.nameEn" class="input-field !w-48" maxlength="100" lang="en" :placeholder="c.name" @change="update(c, { nameEn: c.nameEn || null })" ></td>
              <td class="text-right"><input v-model.number="c.sortOrder" type="number" class="input-field !w-20 text-right tnum ml-auto" @change="update(c, { sortOrder: c.sortOrder })" ></td>
              <td class="whitespace-nowrap">
                <button type="button" :class="c.isActive ? 'badge-success' : 'badge-neutral'" @click="update(c, { isActive: !c.isActive })">
                  {{ c.isActive ? $t('product.on_sale') : $t('product.hidden') }}
                </button>
              </td>
              <td class="text-right whitespace-nowrap">
                <button v-if="authStore.isAdmin" type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(c)"><AppIcon name="trash" class="h-4 w-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import type { Category } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const categories = ref<Category[]>([]);
const search = ref('');
const newName = ref('');
const newNameEn = ref('');
const loading = ref(false);
const saving = ref(false);

// A short list: filter it here rather than asking the server.
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return q ? categories.value.filter((c) => c.name.toLowerCase().includes(q)) : categories.value;
});

const load = async () => {
  loading.value = true;
  try {
    categories.value = await catalogRepository.getCategories(true);
  } finally {
    loading.value = false;
  }
};

const create = async () => {
  saving.value = true;
  try {
    await catalogRepository.createCategory({ name: newName.value, nameEn: newNameEn.value || null, sortOrder: categories.value.length });
    newName.value = '';
    newNameEn.value = '';
    await load();
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    saving.value = false;
  }
};

const update = async (c: Category, input: Partial<Category>) => {
  try {
    Object.assign(c, await catalogRepository.updateCategory(c.categoryId, input));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
    void load();
  }
};

const remove = async (c: Category) => {
  const ok = await dialog.confirm({
    message: t('category.delete_confirm', { name: c.name }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => catalogRepository.deleteCategory(c.categoryId),
  });
  if (ok) void load();
};

onMounted(load);

// Live: someone else changed this page's data.
onLiveWork(['category','product'], () => void load());
</script>
