<template>
  <NuxtLink
    v-if="productCard"
    :to="`/product/${productCard.productId}`"
    class="flex items-center gap-2.5 max-w-[82%] p-2 rounded-2xl border transition-opacity hover:opacity-90"
    :class="isSelf ? 'bg-primary text-white border-primary rounded-br-sm' : 'bg-surface border-line text-ink rounded-bl-sm'"
  >
    <div class="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-surface-2 flex items-center justify-center">
      <img v-if="thumbUrl" :src="thumbUrl" :alt="productCard.name" class="w-full h-full object-cover" >
      <AppIcon v-else name="image" class="w-5 h-5 text-ink-subtle" />
    </div>
    <div class="min-w-0">
      <p class="text-xs font-semibold line-clamp-2">{{ productCard.name }}</p>
      <p class="text-xs font-bold tnum mt-0.5" :class="isSelf ? 'text-white/95' : 'text-primary-ink'">{{ productCard.price }}</p>
    </div>
  </NuxtLink>

  <a
    v-else-if="chatImageUrl"
    :href="chatImageUrl"
    target="_blank"
    rel="noopener"
    class="block max-w-[220px] rounded-2xl overflow-hidden border border-line bg-surface shadow-sm hover:opacity-95"
    :class="isSelf ? 'rounded-br-sm' : 'rounded-bl-sm'"
  >
    <img :src="chatImageUrl" alt="" class="w-full h-auto max-h-60 object-cover block" loading="lazy" >
  </a>

  <div
    v-else
    class="max-w-[82%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words"
    :class="isSelf ? 'bg-primary text-white rounded-br-sm' : 'bg-surface border border-line text-ink rounded-bl-sm'"
  >
    {{ body }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useMediaUrl } from '../../composables/useMediaUrl';

const props = defineProps<{ body: string; isSelf: boolean }>();
const media = useMediaUrl();

const PRODUCT_RE = /^\[\[product\|(\d+)\|([^|]*)\|([^|]*)\|([^\]]*)\]\]$/;
const IMAGE_RE = /^\[\[image\|([^\]]+)\]\]$/;

const productCard = computed(() => {
  const m = props.body.match(PRODUCT_RE);
  if (!m) return null;
  return {
    productId: Number(m[1]),
    imageUrl: m[2] || '',
    name: m[3] || '',
    price: m[4] || '',
  };
});

const thumbUrl = computed(() => {
  const raw = productCard.value?.imageUrl;
  return raw ? media(raw) : null;
});

const chatImageUrl = computed(() => {
  const m = props.body.match(IMAGE_RE);
  return m?.[1] ? media(m[1]) : null;
});
</script>
