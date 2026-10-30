<template>
  <div class="max-w-3xl flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="search" :placeholder="$t('category.search_placeholder')" @clear="search = ''" />
    </div>

    <form class="panel p-4 flex flex-wrap items-end gap-3" @submit.prevent="create">
      <label class="flex flex-col gap-1.5 flex-1 min-w-48">
        <span class="text-sm font-semibold">{{ $t('category.new') }}</span>
        <input v-model.trim="newName" class="input-field" required maxlength="100" >
      </label>
      <button type="submit" class="btn-primary" :disabled="saving"><AppIcon name="plus" class="h-4 w-4" />{{ $t('common.add') }}</button>
    </form>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <p v-else-if="!filtered.length" class="py-12 text-center text-sm text-ink-subtle">{{ $t('common.no_data') }}</p>
      <table v-else class="data-table w-full">
        <thead>
          <tr>
            <th class="w-12">#</th>
            <th>{{ $t('category.name') }}</th>
            <th class="w-28 text-right">{{ $t('category.sort') }}</th>
            <th class="w-28">{{ $t('product.status') }}</th>
            <th class="w-28 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(c, i) in filtered" :key="c.categoryId">
            <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
            <td><input v-model.trim="c.name" class="input-field" maxlength="100" @change="update(c, { name: c.name })" ></td>
            <td class="text-right"><input v-model.number="c.sortOrder" type="number" class="input-field w-20 text-right tnum" @change="update(c, { sortOrder: c.sortOrder })" ></td>
            <td>
              <button type="button" :class="c.isActive ? 'badge-success' : 'badge-neutral'" @click="update(c, { isActive: !c.isActive })">
                {{ c.isActive ? $t('product.on_sale') : $t('product.hidden') }}
              </button>
            </td>
            <td class="text-right">
              <button v-if="authStore.isAdmin" type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(c)"><AppIcon name="trash" class="h-4 w-4" /></button>
            </td>
          </tr>
        </tbody>
      </table>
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

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const categories = ref<Category[]>([]);
const search = ref('');
const newName = ref('');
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
    await catalogRepository.createCategory({ name: newName.value, sortOrder: categories.value.length });
    newName.value = '';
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
</script>
