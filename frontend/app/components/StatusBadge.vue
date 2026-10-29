<template>
  <span :class="badgeClass">{{ $t(`${group}.${status}`) }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { STATUS_BADGE, type OrderStatus } from '../domain/models/Order';
import { APPROVAL_BADGE, type ApprovalStatus } from '../domain/models/BackOffice';

const props = withDefaults(defineProps<{ status: string; group?: 'orderStatus' | 'approval' | 'slipStatus' }>(), { group: 'orderStatus' });

const SLIP_BADGE: Record<string, string> = {
  none: 'badge-neutral',
  pending_review: 'badge-warning',
  verified: 'badge-success',
  rejected: 'badge-danger',
};

const badgeClass = computed(() => {
  if (props.group === 'approval') return APPROVAL_BADGE[props.status as ApprovalStatus] ?? 'badge-neutral';
  if (props.group === 'slipStatus') return SLIP_BADGE[props.status] ?? 'badge-neutral';
  return STATUS_BADGE[props.status as OrderStatus] ?? 'badge-neutral';
});
</script>
