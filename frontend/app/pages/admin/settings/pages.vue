<template>
  <div class="max-w-6xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="!pages.length" class="panel" :message="error" retry @retry="load" />
    <div v-else class="grid gap-5 lg:grid-cols-[16rem_1fr] items-start">
      <!-- The pages, in footer order, with whether customers see them -->
      <nav class="panel p-1.5 flex flex-col" :aria-label="$t('nav.info_pages')">
        <button
          v-for="p in pages"
          :key="p.slug"
          type="button"
          :class="['flex items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm', p.slug === current?.slug ? 'bg-primary-soft text-primary-ink font-semibold' : 'hover:bg-surface-2']"
          @click="choose(p.slug)"
        >
          <span class="truncate">{{ p.title || $t(`infoPage.slug_${p.slug}`) }}</span>
          <span :class="p.isPublished ? 'badge-success' : 'badge-neutral'">{{ p.isPublished ? $t('infoPage.published') : $t('infoPage.draft') }}</span>
        </button>
      </nav>

      <form v-if="current" class="panel p-5 flex flex-col gap-3" @submit.prevent="save">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs text-ink-subtle font-mono">/info/{{ current.slug }}</p>
          <NuxtLink :to="`/info/${current.slug}`" target="_blank" class="btn-ghost px-2 text-sm"><AppIcon name="external" class="h-4 w-4" />{{ $t('infoPage.open') }}</NuxtLink>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('infoPage.title') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <input v-model.trim="form.title" class="input-field" maxlength="120" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('infoPage.title') }} <span class="text-ink-subtle font-normal">English</span></span>
            <input v-model.trim="form.titleEn" class="input-field" maxlength="120">
          </label>
        </div>
        <div class="grid gap-3 xl:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('infoPage.body') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <textarea v-model="form.body" rows="14" class="input-field leading-6" maxlength="20000" :placeholder="$t(`infoPage.hint_${current.slug}`)" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('infoPage.body') }} <span class="text-ink-subtle font-normal">English</span></span>
            <textarea v-model="form.bodyEn" rows="14" class="input-field leading-6" maxlength="20000" />
          </label>
        </div>
        <p class="text-xs text-ink-subtle">{{ current.slug === 'contact' ? $t('infoPage.contact_note') : $t('infoPage.text_note') }}</p>
        <label class="flex items-center gap-2 text-sm font-semibold">
          <input v-model="form.isPublished" type="checkbox">{{ $t('infoPage.publish') }}
        </label>
        <FormError :message="error" />
        <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { settingsRepository } from '../../../infrastructure/api/SettingsRepository';
import { INFO_PAGES, type InfoPage } from '../../../domain/models/Settings';
import { useInfoPageLinks } from '../../../composables/useShop';
import { useDialog } from '../../../composables/useDialog';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const footerLinks = useInfoPageLinks();
const pages = ref<InfoPage[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const form = reactive({ title: '', titleEn: '', body: '', bodyEn: '', isPublished: false });

// The page being edited is in the address (?page=returns), so a reload stays on it.
const current = computed(() => pages.value.find((p) => p.slug === route.query.page) ?? pages.value[0]);
const fill = (p: InfoPage | undefined) => {
  if (!p) return;
  Object.assign(form, {
    // A page not written yet starts with its usual name.
    title: p.title || t(`infoPage.slug_${p.slug}`), titleEn: p.titleEn ?? '',
    body: p.body, bodyEn: p.bodyEn ?? '', isPublished: p.isPublished,
  });
  error.value = '';
};
const choose = (slug: string) => {
  void router.replace({ query: { page: slug } });
  fill(pages.value.find((p) => p.slug === slug));
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    pages.value = await settingsRepository.getAllPages();
    fill(current.value);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const save = async () => {
  const p = current.value;
  if (!p) return;
  saving.value = true;
  error.value = '';
  try {
    const saved = await settingsRepository.updatePage(p.slug, { ...form, titleEn: form.titleEn || null, bodyEn: form.bodyEn || null });
    pages.value = pages.value.map((x) => (x.slug === saved.slug ? saved : x));
    // The footer follows straight away.
    footerLinks.value = INFO_PAGES.map((slug) => pages.value.find((x) => x.slug === slug)).filter((x): x is InfoPage => !!x?.isPublished);
    fill(saved);
    void dialog.success(t('common.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>
