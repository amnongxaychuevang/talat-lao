<template>
  <div ref="root" class="relative">
    <div v-if="modelValue" class="flex items-center justify-between gap-2 px-3 py-2 rounded border border-primary bg-primary-soft">
      <span class="min-w-0">
        <span class="block text-sm font-semibold truncate">{{ modelValue.fullName || modelValue.username }}</span>
        <span class="block text-xs text-ink-muted">{{ modelValue.username }} · {{ modelValue.phone }}</span>
      </span>
      <button type="button" class="btn-ghost px-2" :aria-label="$t('common.clear')" @click="$emit('update:modelValue', null)">
        <AppIcon name="close" class="h-4 w-4" />
      </button>
    </div>
    <template v-else>
      <div class="relative">
        <AppIcon name="search" class="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
        <input v-model="input" type="search" class="search-bar" :placeholder="$t('picker.customer_placeholder')" :aria-label="$t('picker.customer_placeholder')" @input="onInput" @focus="open = true" >
      </div>
      <ul v-if="open && results.length" class="panel-float absolute left-0 right-0 top-full mt-1 z-50 max-h-72 overflow-y-auto">
        <li v-for="c in results" :key="c.userId">
          <button type="button" class="w-full px-3 py-2 flex items-center gap-3 text-left text-sm hover:bg-surface-2" :disabled="!c.isActive" @click="pick(c)">
            <span class="flex-1 min-w-0">
              <span class="block font-semibold truncate">{{ c.fullName || c.username }}</span>
              <span class="block text-xs text-ink-subtle">{{ c.username }} · {{ c.phone }}</span>
            </span>
            <span v-if="!c.isActive" class="badge-danger">{{ $t('account.banned') }}</span>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { backOfficeRepository } from '../../infrastructure/api/BackOfficeRepository';
import type { Customer } from '../../domain/models/User';
import { useSearch } from '../../composables/useSearch';

defineProps<{ modelValue: Customer | null }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: Customer | null): void }>();

const root = ref<HTMLElement | null>(null);
const results = ref<Customer[]>([]);
const open = ref(false);

const { input, onInput, clear } = useSearch(async (search) => {
  results.value = search ? (await backOfficeRepository.getCustomers({ search, limit: 10 })).customers : [];
  open.value = true;
}, 250);

const pick = (customer: Customer) => {
  emit('update:modelValue', customer);
  clear();
  results.value = [];
};

const onDocumentClick = (e: MouseEvent) => {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
</script>
