<template>
  <Teleport to="body">
    <Transition name="app-modal">
      <div v-if="open" class="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4" @keydown.esc="close">
        <div class="absolute inset-0 bg-ink/40" @click="close" />
        <div
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :class="['relative w-full panel-float flex flex-col max-h-[85vh] sm:max-h-[90vh]', sizes[size]]"
        >
          <header class="flex items-center justify-between gap-3 px-4 py-1.5 sm:py-2 border-b border-line shrink-0">
            <div class="min-w-0">
              <h2 :id="titleId" class="text-sm sm:text-[15px] font-bold leading-5 truncate">{{ title }}</h2>
              <p v-if="subtitle" class="mt-0.5 text-xs text-ink-muted truncate">{{ subtitle }}</p>
            </div>
            <button
              type="button"
              class="w-7 h-7 -mr-1 rounded flex items-center justify-center text-ink-subtle hover:bg-surface-2 hover:text-ink transition-colors shrink-0"
              :aria-label="$t('common.close')"
              @click="close"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </header>
          <div class="px-4 py-3 overflow-y-auto">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="modal-footer flex items-center justify-end gap-2 px-4 py-1.5 sm:py-2 border-t border-line bg-surface-2/50 shrink-0">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { useId } from 'vue';

withDefaults(defineProps<{ open: boolean; title: string; subtitle?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }>(), { size: 'md', subtitle: undefined });
const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>();

const titleId = useId();
const sizes = { sm: 'max-w-lg', md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' };
const close = () => emit('update:open', false);
</script>

<style scoped lang="postcss">
.app-modal-enter-active, .app-modal-leave-active { transition: opacity 0.15s ease; }
.app-modal-enter-from, .app-modal-leave-to { opacity: 0; }
.modal-footer :deep(:is(.btn-primary, .btn-secondary, .btn-danger, .btn-ghost, .btn-accent)) {
  @apply h-8 px-3 text-xs sm:text-sm;
}
</style>
