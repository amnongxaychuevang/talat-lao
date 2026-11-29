<template>
  <div class="w-full max-w-2xl mx-auto flex flex-col gap-3.5 sm:gap-5">
    <NuxtLink to="/account/disputes" class="btn-ghost self-start px-2 -mb-3"><AppIcon name="back" class="h-4 w-4" />{{ $t('product_page.back') }}</NuxtLink>
    <PageHeader :title="$t('dispute.title')" />
    <DisputeThread :dispute-id="disputeId" />
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router';
import DisputeThread from '../../../components/DisputeThread.vue';

const disputeId = Number(useRoute().params.id);
</script>
