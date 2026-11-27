<template>
  <div class="w-full max-w-3xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <nav class="flex items-center gap-1.5 text-sm text-ink-muted" :aria-label="$t('product_page.shop')">
      <BackButton />
      <NuxtLink to="/" class="hover:text-primary-ink">{{ $t('product_page.shop') }}</NuxtLink>
      <span aria-hidden="true">›</span>
      <span class="text-ink">{{ page ? title : $t('infoPage.not_found') }}</span>
    </nav>

    <EmptyState v-if="!page" class="panel" icon="search" :message="$t('infoPage.not_found')">
      <NuxtLink to="/" class="btn-secondary">{{ $t('shop.continue_shopping') }}</NuxtLink>
    </EmptyState>
    <article v-else class="panel p-4 sm:p-8 flex flex-col gap-4">
      <p v-if="!page.isPublished" class="rounded border border-warning-line bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">{{ $t('infoPage.draft_preview') }}</p>
      <h1 class="text-2xl font-bold">{{ title }}</h1>
      <!-- Plain text the shop wrote: line breaks kept, never read as HTML -->
      <div class="text-[15px] leading-7 whitespace-pre-line break-words">{{ body }}</div>

      <!-- Contact page: the shop's own details under the text -->
      <ul v-if="page.slug === 'contact'" class="mt-2 flex flex-col gap-2 border-t border-line pt-4 text-sm">
        <li v-if="whatsapp"><a :href="`https://wa.me/${whatsapp}`" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 font-semibold text-primary-ink"><AppIcon name="chat" class="h-4 w-4" />WhatsApp {{ profile?.shopPhone }}</a></li>
        <li v-if="profile?.email"><a :href="`mailto:${profile.email}`" class="inline-flex items-center gap-2 font-semibold text-primary-ink"><AppIcon name="mail" class="h-4 w-4" />{{ profile.email }}</a></li>
        <li v-if="profile?.facebookUrl"><a :href="profile.facebookUrl" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 font-semibold text-primary-ink"><AppIcon name="external" class="h-4 w-4" />Facebook</a></li>
        <li v-if="shop.address.value" class="flex gap-2 text-ink-muted"><AppIcon name="home" class="h-4 w-4 shrink-0 mt-0.5" /><span class="whitespace-pre-line">{{ shop.address.value }}</span></li>
        <li v-if="shop.openingHours.value" class="flex gap-2 text-ink-muted"><AppIcon name="clock" class="h-4 w-4 shrink-0 mt-0.5" />{{ shop.openingHours.value }}</li>
      </ul>
      <p v-if="page.updatedAt" class="text-xs text-ink-subtle">{{ $t('infoPage.updated', { date: f.date(page.updatedAt) }) }}</p>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { settingsRepository } from '../../infrastructure/api/SettingsRepository';
import { useShop } from '../../composables/useShop';
import { useLocalized } from '../../composables/useLocalized';
import { useFormat } from '../../composables/useFormat';
import { useAuthStore } from '../../application/stores/auth';
import { whatsappNumber } from '../../domain/models/Order';
import { useSiteUrl } from '../../composables/useSiteUrl';

const route = useRoute();
const { t } = useI18n();
const { pick } = useLocalized();
const f = useFormat();
const shop = useShop();
const profile = shop.profile;
const authStore = useAuthStore();
const slug = String(route.params.slug);

// Rendered on the server for link previews and search engines; drafts only for a signed-in admin.
const { data: page, refresh } = await useAsyncData(`info-${slug}`, () => settingsRepository.getPage(slug).catch(() => null));
onMounted(() => { if (!page.value && authStore.isAdmin) void refresh(); });

const title = computed(() => (page.value ? pick(page.value.title, page.value.titleEn) : ''));
const body = computed(() => (page.value ? pick(page.value.body, page.value.bodyEn) : ''));
const whatsapp = computed(() => (profile.value?.shopPhone ? whatsappNumber(profile.value.shopPhone) : null));

useHead({ link: [{ rel: 'canonical', href: useSiteUrl()(`/info/${slug}`) }] });
useSeoMeta({
  title: () => title.value || t('infoPage.not_found'),
  description: () => body.value.replace(/\s+/g, ' ').slice(0, 160) || undefined,
});
</script>
