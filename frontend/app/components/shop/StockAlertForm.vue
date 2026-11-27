<template>
  <!-- Sold out: ask to be told when it is back (customers in one tap, guests with an e-mail) -->
  <div class="flex flex-col gap-2">
    <p v-if="done" class="flex items-center gap-2 rounded border border-success-line bg-success-soft px-3 py-2 text-sm font-semibold text-success" role="status">
      <AppIcon name="check" class="h-4 w-4" />{{ $t('stockAlert.done') }}
    </p>
    <form v-else class="flex flex-col gap-2 sm:flex-row" @submit.prevent="send">
      <input
        v-if="!auth.isCustomer"
        v-model.trim="email"
        type="email"
        required
        maxlength="255"
        autocomplete="email"
        class="input-field flex-1"
        placeholder="name@example.com"
        :aria-label="$t('checkout.email')"
      >
      <button type="submit" class="btn-secondary h-11 border-primary text-primary-ink" :class="auth.isCustomer ? 'w-full' : ''" :disabled="busy">
        <AppIcon name="bell" class="h-4 w-4" />{{ $t('stockAlert.ask') }}
      </button>
    </form>
    <FormError :message="error" />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../application/stores/auth';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { getErrorMessage } from '../../utils/errors';

const props = defineProps<{ productId: number }>();
const auth = useAuthStore();
const { locale } = useI18n();
const email = ref('');
const busy = ref(false);
const done = ref(false);
const error = ref('');
// Another colour/size picked: ask again for that one.
watch(() => props.productId, () => { done.value = false; error.value = ''; });

const send = async () => {
  busy.value = true;
  error.value = '';
  try {
    await catalogRepository.requestStockAlert(props.productId, { email: email.value || undefined, lang: locale.value === 'en' ? 'en' : 'lo' });
    done.value = true;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};
</script>
