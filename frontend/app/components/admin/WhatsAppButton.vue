<template>
  <!-- Ready-made WhatsApp messages to the customer; the one that fits the bill comes first.
       Opens WhatsApp with the text filled in; staff check it and press send themselves. -->
  <div v-if="phone" ref="root" class="relative">
    <button type="button" class="btn-secondary" :aria-expanded="open" @click="open = !open">
      <svg class="h-4 w-4 text-[#25D366]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3Z" />
      </svg>
      WhatsApp
    </button>
    <div v-if="open" class="panel-float absolute right-0 top-full mt-2 w-72 p-1.5 z-30">
      <a
        v-for="item in items"
        :key="item.key"
        :href="item.href"
        target="_blank"
        rel="noopener"
        class="flex items-center justify-between gap-2 px-3 py-2 rounded text-sm hover:bg-surface-2"
        @click="open = false"
      >
        <span>{{ $t(`whatsapp.label_${item.key}`) }}</span>
        <span v-if="item.key === suggested" class="badge-success">{{ $t('whatsapp.suggested') }}</span>
      </a>
      <p class="px-3 pt-2 pb-1 text-[11px] text-ink-subtle border-t border-line mt-1">{{ $t('whatsapp.hint', { phone: order.contactPhone }) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTrackingLink } from '../../composables/useTrackingLink';
import { useShop } from '../../composables/useShop';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { suggestedWhatsApp, whatsappNumber, type Order, type WhatsAppTemplate } from '../../domain/models/Order';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';

const props = defineProps<{ order: Order }>();

const { t } = useI18n();
const f = useFormat();
const open = ref(false);
const root = ref<HTMLElement | null>(null);

const courierLink = useTrackingLink();
const { name: platformName } = useShop();
const { pick } = useLocalized();
// The shop that sold this bill (marketplace), not the platform brand.
const shopName = computed(() => (props.order.shopName ? pick(props.order.shopName, props.order.shopNameEn ?? null) : platformName.value));
const phone = computed(() => whatsappNumber(props.order.contactPhone));
const suggested = computed(() => suggestedWhatsApp(props.order));

// The customer's own tracking page: shows the bill, takes the slip, shows the parcel number.
const trackLink = computed(() => {
  const origin = import.meta.client ? window.location.origin : '';
  const query = new URLSearchParams({ orderNo: props.order.orderNo, phone: props.order.contactPhone });
  return `${origin}/track?${query}`;
});

const message = (key: WhatsAppTemplate) => t(`whatsapp.text_${key}`, {
  name: props.order.recipientName,
  shop: shopName.value,
  orderNo: props.order.orderNo,
  total: f.money(props.order.totalAmount ?? 0),
  courier: props.order.courier ? t(`courier.${props.order.courier}`) : '—',
  trackingNo: [props.order.trackingNo || '—', courierLink(props.order)].filter(Boolean).join('\n'),
  reason: props.order.slipMessage ? `: ${props.order.slipMessage}` : '',
  link: trackLink.value,
});

const ALL: WhatsAppTemplate[] = ['pay', 'slip_rejected', 'paid', 'shipped', 'ready_pickup'];
const items = computed(() => {
  // The suggested message first, then the rest that still make sense for this bill.
  const keys = ALL.filter((k) => (k === 'shipped' ? !!props.order.trackingNo : k === 'ready_pickup' ? props.order.courier === 'pickup' : true));
  const ordered = suggested.value ? [suggested.value, ...keys.filter((k) => k !== suggested.value)] : keys;
  return ordered.map((key) => ({ key, href: `https://wa.me/${phone.value}?text=${encodeURIComponent(message(key))}` }));
});

const onDocumentClick = (e: MouseEvent) => {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
</script>
