<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <AppDialog />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

// <html lang> follows the chosen language, so the browser and screen readers read it right.
// The tab shows the brand, after the page's own title when it has one.
const { locale, t } = useI18n();
useHead({
  htmlAttrs: { lang: locale },
  titleTemplate: (title?: string) => (title ? `${title} · ${t('layout.brand')}` : t('layout.brand')),
});
</script>
