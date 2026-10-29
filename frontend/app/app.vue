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
const { locale } = useI18n();
useHead({ htmlAttrs: { lang: locale } });
</script>
