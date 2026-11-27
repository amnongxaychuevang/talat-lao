<template>
  <!-- Sign-in / sign-up frame: the shop's side on the left (wide screens), the form on the right -->
  <div :class="['w-full mx-auto my-auto py-6', wide ? 'max-w-6xl' : 'max-w-5xl']">
    <div class="auth-card panel overflow-hidden grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside class="auth-brand relative overflow-hidden hidden lg:flex flex-col gap-8 p-10 text-white" :aria-label="shopName">
        <div class="relative z-10 flex flex-col gap-2 auth-brand-head">
          <h2 class="text-3xl font-extrabold leading-tight">{{ $t('auth.shell_title') }}</h2>
          <p class="text-white/80">{{ $t('auth.shell_subtitle', { brand: shopName }) }}</p>
        </div>

        <!-- What an account gives a customer -->
        <ul class="relative z-10 flex flex-col gap-3.5">
          <li
            v-for="(perk, idx) in PERKS"
            :key="perk.key"
            class="auth-perk flex items-center gap-3"
            :style="{ '--stagger': `${idx * 65 + 120}ms` }"
          >
            <span class="w-9 h-9 shrink-0 rounded-full bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <AppIcon :name="perk.icon" class="h-[18px] w-[18px]" />
            </span>
            <span class="text-sm font-semibold">{{ $t(`auth.${perk.key}`) }}</span>
          </li>
        </ul>

        <!-- The shop's best sellers right now (real products, nothing when there are none) -->
        <div v-if="photos.length" class="relative z-10 mt-auto grid grid-cols-3 gap-3">
          <NuxtLink
            v-for="(p, idx) in photos"
            :key="p.key"
            :to="`/product/${p.productId}`"
            class="auth-photo aspect-square rounded-lg overflow-hidden bg-white/10 ring-1 ring-white/20 hover:ring-white/70 hover:scale-[1.04] transition duration-300"
            :style="{ '--stagger': `${idx * 75 + 320}ms` }"
            :title="p.name"
          >
            <img :src="p.src" :alt="p.name" class="w-full h-full object-cover" loading="lazy">
          </NuxtLink>
        </div>
      </aside>

      <div class="auth-form-pane p-5 sm:p-10 flex flex-col justify-center">
        <BackButton fallback="/" class="md:hidden self-start -mt-1 -ml-1 mb-2" />
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useShop } from '../../composables/useShop';
import { onMounted, ref } from 'vue';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { useThumbUrl } from '../../composables/useMediaUrl';
import { useLocalized } from '../../composables/useLocalized';

const { name: shopName } = useShop();

const { pick } = useLocalized();

// `wide` for the sign-up form (two columns of fields).
defineProps<{ wide?: boolean }>();

const PERKS = [
  { key: 'perk_prices', icon: 'tag' },
  { key: 'perk_address', icon: 'truck' },
  { key: 'perk_orders', icon: 'receipt' },
  { key: 'perk_alerts', icon: 'bell' },
] as const;

const thumb = useThumbUrl();
const photos = ref<{ key: string; productId: number; name: string; src: string }[]>([]);

onMounted(async () => {
  try {
    const groups = await catalogRepository.getBestSellers(6);
    photos.value = groups
      .filter((g) => g.imageUrl && g.variants.length)
      .slice(0, 3)
      .map((g) => ({ key: g.key, productId: g.variants[0]!.productId, name: pick(g.name, g.nameEn), src: thumb(g.imageUrl)! }));
  } catch {
    // Pictures are decoration; the panel still reads well without them.
  }
});
</script>

<style scoped lang="postcss">
.auth-card {
  animation: authCardIn 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.auth-brand {
  background:
    radial-gradient(circle at 85% 10%, rgb(255 255 255 / 0.14), transparent 45%),
    radial-gradient(circle at 10% 95%, rgb(251 191 36 / 0.22), transparent 40%),
    linear-gradient(150deg, rgb(var(--primary)), rgb(var(--primary-hover)));
}

.auth-brand::before {
  content: '';
  position: absolute;
  inset: -35%;
  background: radial-gradient(circle at 30% 30%, rgb(255 255 255 / 0.14), transparent 55%);
  animation: authAmbient 14s ease-in-out infinite alternate;
  pointer-events: none;
}

.auth-brand-head {
  animation: authSlideRight 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.06s both;
}

.auth-perk {
  animation: authSlideRight 0.4s cubic-bezier(0.16, 1, 0.3, 1) var(--stagger, 120ms) both;
}

.auth-photo {
  animation: authPopIn 0.42s cubic-bezier(0.16, 1, 0.3, 1) var(--stagger, 320ms) both;
}

.auth-form-pane :deep(form > *),
.auth-form-pane :deep(> div > *) {
  animation: authFadeUp 0.38s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.auth-form-pane :deep(form > *:nth-child(1)),
.auth-form-pane :deep(> div > *:nth-child(1)) { animation-delay: 40ms; }
.auth-form-pane :deep(form > *:nth-child(2)),
.auth-form-pane :deep(> div > *:nth-child(2)) { animation-delay: 80ms; }
.auth-form-pane :deep(form > *:nth-child(3)),
.auth-form-pane :deep(> div > *:nth-child(3)) { animation-delay: 120ms; }
.auth-form-pane :deep(form > *:nth-child(4)),
.auth-form-pane :deep(> div > *:nth-child(4)) { animation-delay: 160ms; }
.auth-form-pane :deep(form > *:nth-child(5)),
.auth-form-pane :deep(> div > *:nth-child(5)) { animation-delay: 200ms; }
.auth-form-pane :deep(form > *:nth-child(6)),
.auth-form-pane :deep(> div > *:nth-child(6)) { animation-delay: 240ms; }
.auth-form-pane :deep(form > *:nth-child(7)),
.auth-form-pane :deep(> div > *:nth-child(7)) { animation-delay: 280ms; }

.auth-form-pane :deep(.btn-primary),
.auth-form-pane :deep(.btn-secondary) {
  transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, box-shadow 0.2s ease;
}
.auth-form-pane :deep(.input-field),
.auth-form-pane :deep(.btn-primary) {
  @apply h-11 sm:h-9;
}
.auth-form-pane :deep(.btn-primary:active:not(:disabled)),
.auth-form-pane :deep(.btn-secondary:active:not(:disabled)) {
  transform: scale(0.985);
}

@keyframes authCardIn {
  from { opacity: 0; transform: translateY(14px) scale(0.985); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes authFadeUp {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

@keyframes authSlideRight {
  from { opacity: 0; transform: translateX(-10px); }
  to   { opacity: 1; transform: translateX(0); }
}

@keyframes authPopIn {
  from { opacity: 0; transform: scale(0.92); }
  to   { opacity: 1; transform: scale(1); }
}

@keyframes authAmbient {
  from { transform: translate(-4%, -4%) scale(1); }
  to   { transform: translate(8%, 6%) scale(1.08); }
}

@media (prefers-reduced-motion: reduce) {
  .auth-card,
  .auth-brand::before,
  .auth-brand-head,
  .auth-perk,
  .auth-photo,
  .auth-form-pane :deep(form > *),
  .auth-form-pane :deep(> div > *) {
    animation: none !important;
  }
}
</style>
