<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-ink-muted">{{ $t('banner.hint') }}</p>
      <button type="button" class="btn-primary" @click="open(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('banner.add') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" icon="image" :message="$t('banner.none')" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('banner.picture') }}</th>
              <th>{{ $t('banner.title') }}</th>
              <th>{{ $t('banner.link') }}</th>
              <th>{{ $t('banner.dates') }}</th>
              <th class="text-right">{{ $t('banner.order') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th class="w-24 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(b, i) in rows" :key="b.bannerId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td><img :src="media(bannerSmall(b.imageUrl)) ?? undefined" alt="" class="h-12 w-36 rounded object-cover bg-surface-2"></td>
              <td>{{ b.title || '—' }}<span v-if="b.titleEn" class="block text-xs text-ink-subtle">{{ b.titleEn }}</span></td>
              <td class="font-mono text-xs text-ink-muted max-w-56 truncate">{{ b.linkUrl || '—' }}</td>
              <td class="text-xs text-ink-muted tnum whitespace-nowrap">{{ b.startsAt ? f.dateTime(b.startsAt) : '…' }} – {{ b.endsAt ? f.dateTime(b.endsAt) : '…' }}</td>
              <td class="text-right tnum">{{ b.sortOrder }}</td>
              <td><span :class="state(b).tone">{{ state(b).label }}</span></td>
              <td class="text-right whitespace-nowrap">
                <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="open(b)"><AppIcon name="edit" class="h-4 w-4" /></button>
                <button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(b)"><AppIcon name="trash" class="h-4 w-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal :open="editorOpen" :title="editing ? $t('banner.edit') : $t('banner.add')" size="lg" @update:open="editorOpen = $event">
      <form id="banner-form" class="flex flex-col gap-3" @submit.prevent="save">
        <div class="flex flex-col gap-2">
          <span class="text-sm font-semibold">{{ $t('banner.picture') }}</span>
          <img v-if="preview" :src="preview" alt="" class="aspect-[3/1] w-full rounded-lg object-cover bg-surface-2">
          <label class="btn-secondary self-start cursor-pointer">
            <AppIcon name="upload" class="h-4 w-4" />{{ preview ? $t('banner.change_picture') : $t('banner.choose_picture') }}
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="pickFile">
          </label>
          <span class="text-xs text-ink-subtle">{{ $t('banner.picture_hint') }}</span>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('banner.title') }} <span class="font-normal text-ink-subtle">({{ $t('common.lang_lao') }})</span></span>
            <input v-model.trim="form.title" class="input-field" maxlength="150">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('banner.title') }} <span class="font-normal text-ink-subtle">({{ $t('common.lang_en') }})</span></span>
            <input v-model.trim="form.titleEn" class="input-field" maxlength="150">
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('banner.link') }} <span class="font-normal text-ink-subtle">{{ $t('checkout.optional') }}</span></span>
          <input v-model.trim="form.linkUrl" class="input-field font-mono text-sm" maxlength="500" placeholder="/?category=1  ·  /product/12  ·  https://…">
          <span class="text-xs text-ink-subtle">{{ $t('banner.link_hint') }}</span>
        </label>
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('banner.starts') }}</span>
            <input v-model="form.startsAt" type="datetime-local" class="input-field">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('banner.ends') }}</span>
            <input v-model="form.endsAt" type="datetime-local" class="input-field">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('banner.order') }}</span>
            <input v-model.number="form.sortOrder" type="number" min="0" max="999" class="input-field tnum">
          </label>
        </div>
        <label class="flex items-center gap-2 text-sm font-semibold"><input v-model="form.isActive" type="checkbox">{{ $t('banner.active') }}</label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="banner-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { bannerSmall, isSafeBannerLink, type Banner } from '../../domain/models/Banner';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { useDialog } from '../../composables/useDialog';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const f = useFormat();
const media = useMediaUrl();
const dialog = useDialog();
const rows = ref<Banner[]>([]);
const loading = ref(false);
const error = ref('');
const editorOpen = ref(false);
const editing = ref<Banner | null>(null);
const file = ref<File | null>(null);
const preview = ref<string | null>(null);
const form = reactive({ title: '', titleEn: '', linkUrl: '', startsAt: '', endsAt: '', sortOrder: 0, isActive: true });
const saving = ref(false);
const formError = ref('');

// "2026-11-20T10:00" in the admin's own clock ↔ ISO.
const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : '');

const state = (b: Banner) => {
  const now = Date.now();
  if (!b.isActive) return { label: t('banner.off'), tone: 'badge-neutral' };
  if (b.startsAt && new Date(b.startsAt).getTime() > now) return { label: t('banner.scheduled'), tone: 'badge-info' };
  if (b.endsAt && new Date(b.endsAt).getTime() <= now) return { label: t('banner.ended'), tone: 'badge-neutral' };
  return { label: t('banner.showing'), tone: 'badge-success' };
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    rows.value = await settingsRepository.getAllBanners();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const open = (b: Banner | null) => {
  editing.value = b;
  file.value = null;
  preview.value = b ? media(b.imageUrl) : null;
  Object.assign(form, {
    title: b?.title ?? '', titleEn: b?.titleEn ?? '', linkUrl: b?.linkUrl ?? '',
    startsAt: toLocal(b?.startsAt ?? null), endsAt: toLocal(b?.endsAt ?? null),
    sortOrder: b?.sortOrder ?? rows.value.length, isActive: b?.isActive ?? true,
  });
  formError.value = '';
  editorOpen.value = true;
};

const pickFile = (e: Event) => {
  const input = e.target as HTMLInputElement;
  file.value = input.files?.[0] ?? null;
  if (file.value) preview.value = URL.createObjectURL(file.value);
};

const save = async () => {
  formError.value = '';
  if (!editing.value && !file.value) { formError.value = t('banner.need_picture'); return; }
  if (form.linkUrl && !isSafeBannerLink(form.linkUrl)) { formError.value = t('banner.bad_link'); return; }
  const data = new FormData();
  if (file.value) data.append('image', file.value);
  data.append('title', form.title);
  data.append('titleEn', form.titleEn);
  data.append('linkUrl', form.linkUrl);
  data.append('startsAt', fromLocal(form.startsAt));
  data.append('endsAt', fromLocal(form.endsAt));
  data.append('sortOrder', String(form.sortOrder || 0));
  data.append('isActive', String(form.isActive));
  saving.value = true;
  try {
    if (editing.value) await settingsRepository.updateBanner(editing.value.bannerId, data);
    else await settingsRepository.createBanner(data);
    editorOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const remove = async (b: Banner) => {
  const ok = await dialog.confirm({
    message: t('banner.delete_confirm'),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => settingsRepository.deleteBanner(b.bannerId),
  });
  if (ok) await load();
};

onMounted(load);
onLiveWork(['banner'], () => void load());
</script>
