<template>
  <!-- The one error box under a form or inside a popup; renders nothing without a message -->
  <p v-if="message" role="alert" class="rounded border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">{{ message }}</p>
</template>

<script setup lang="ts">
defineProps<{ message?: string | null }>();
</script>
