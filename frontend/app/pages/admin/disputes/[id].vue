<template>
  <div class="max-w-3xl flex flex-col gap-4 page-enter">
    <BackButton fallback="/admin/disputes" />
    <DisputeThread :dispute-id="disputeId" />
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router';
import DisputeThread from '../../../components/DisputeThread.vue';

definePageMeta({ layout: 'admin' });

const disputeId = Number(useRoute().params.id);
</script>
