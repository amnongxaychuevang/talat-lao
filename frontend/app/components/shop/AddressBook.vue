<template>
  <!-- More places to send to, each with who receives it; used at checkout too -->
  <section class="panel p-5 flex flex-col gap-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-bold">{{ $t('addressBook.title') }}</h2>
        <p class="text-xs text-ink-subtle">{{ $t('addressBook.hint', { max: MAX }) }}</p>
      </div>
      <button v-if="list.length < MAX" type="button" class="btn-secondary" @click="open(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('addressBook.add') }}</button>
    </div>

    <LoadingSpinner v-if="loading" />
    <p v-else-if="!list.length" class="text-sm text-ink-muted">{{ $t('addressBook.none') }}</p>
    <ul v-else class="flex flex-col divide-y divide-line">
      <li v-for="a in list" :key="a.addressId" class="py-3 flex items-start gap-3">
        <AppIcon name="home" class="h-4 w-4 mt-0.5 text-ink-subtle shrink-0" />
        <div class="flex-1 min-w-0 text-sm">
          <p class="font-semibold">{{ a.label }}</p>
          <p class="text-ink-muted">{{ a.recipientName }} · <span class="tnum">{{ a.phone }}</span></p>
          <p class="text-ink-muted">{{ formatAddress(a) }}</p>
        </div>
        <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="open(a)"><AppIcon name="edit" class="h-4 w-4" /></button>
        <button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(a)"><AppIcon name="trash" class="h-4 w-4" /></button>
      </li>
    </ul>

    <AppModal :open="editorOpen" :title="editing ? $t('addressBook.edit') : $t('addressBook.add')" @update:open="editorOpen = $event">
      <form id="address-form" class="flex flex-col gap-3" @submit.prevent="save">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('addressBook.label') }}</span>
          <input v-model.trim="form.label" class="input-field" required maxlength="50" :placeholder="$t('addressBook.label_hint')">
        </label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.recipient') }}</span>
            <input v-model.trim="form.recipientName" class="input-field" required maxlength="150" autocomplete="name">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
            <input v-model.trim="form.phone" class="input-field tnum" required inputmode="tel" minlength="9" maxlength="20" autocomplete="tel">
          </label>
        </div>
        <AddressFields :model-value="place" />
        <FormError :message="error" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false">{{ $t('common.cancel') }}</button>
        <button type="submit" form="address-form" class="btn-primary" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AddressFields from './AddressFields.vue';
import { addressRepository } from '../../infrastructure/api/AddressRepository';
import { emptyAddress, formatAddress, MAX_SAVED_ADDRESSES as MAX, type SavedAddress } from '../../domain/models/Address';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';

const { t } = useI18n();
const dialog = useDialog();
const list = ref<SavedAddress[]>([]);
const loading = ref(true);
const editorOpen = ref(false);
const editing = ref<SavedAddress | null>(null);
const form = reactive({ label: '', recipientName: '', phone: '' });
const place = reactive(emptyAddress());
const saving = ref(false);
const error = ref('');

const load = async () => {
  try {
    list.value = await addressRepository.list();
  } finally {
    loading.value = false;
  }
};

const open = (a: SavedAddress | null) => {
  editing.value = a;
  Object.assign(form, { label: a?.label ?? '', recipientName: a?.recipientName ?? '', phone: a?.phone ?? '' });
  Object.assign(place, a ? { detail: a.detail, province: a.province, district: a.district, village: a.village } : emptyAddress());
  error.value = '';
  editorOpen.value = true;
};

const save = async () => {
  saving.value = true;
  error.value = '';
  try {
    const input = { ...form, ...place };
    if (editing.value) await addressRepository.update(editing.value.addressId, input);
    else await addressRepository.create(input);
    editorOpen.value = false;
    await load();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const remove = async (a: SavedAddress) => {
  const ok = await dialog.confirm({
    message: t('addressBook.delete_confirm', { label: a.label }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => addressRepository.remove(a.addressId),
  });
  if (ok) await load();
};

onMounted(load);
</script>
