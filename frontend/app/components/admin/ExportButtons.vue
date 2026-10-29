<template>
  <div v-if="authStore.isAdmin" class="flex items-center gap-2 print:hidden">
    <button type="button" class="btn-secondary" :disabled="exporting" :title="$t('export.excel_hint')" @click="excel">
      <AppIcon name="download" class="h-4 w-4" />
      {{ exporting ? $t('export.preparing') : $t('export.excel') }}
    </button>
    <button v-if="printable" type="button" class="btn-secondary" :title="$t('export.pdf_hint')" @click="print">
      <AppIcon name="print" class="h-4 w-4" />{{ $t('export.pdf') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '../../application/stores/auth';
import { useServerExport } from '../../composables/useServerExport';

// Admin only: exports hold phones, addresses, cost and profit (the server checks too).
const props = withDefaults(defineProps<{
  /** API path, e.g. "/orders/export". */
  path: string;
  /** Same filters as the screen. */
  filters?: Record<string, string | number | boolean | null | undefined>;
  fileName: string;
  /** Show "Print / PDF" (the browser's print dialog can save as PDF). */
  printable?: boolean;
}>(), { filters: () => ({}), printable: false });

const authStore = useAuthStore();
const { exporting, download } = useServerExport();
const excel = () => download(props.path, props.filters, props.fileName);
const print = () => window.print();
</script>
