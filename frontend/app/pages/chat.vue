<template>
  <div class="w-full flex-1 min-h-0 flex flex-col md:max-w-6xl md:mx-auto md:h-[calc(100vh-8.5rem)]">
    <!-- Desktop Split Container -->
    <div class="flex-1 min-h-0 flex flex-col md:flex-row gap-4 h-full">
      <!-- Left Sidebar (Desktop Only) -->
      <aside class="hidden md:flex flex-col w-80 lg:w-88 shrink-0 gap-3.5 h-full overflow-y-auto">
        <!-- Shop Profile Card -->
        <div class="panel p-4 bg-surface border border-line rounded-2xl shadow-xs flex flex-col gap-3">
          <div class="flex items-start gap-3">
            <div class="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-surface-2 flex items-center justify-center border border-line">
              <img
                v-if="thumb(activeShop?.logoUrl)"
                :src="thumb(activeShop?.logoUrl)!"
                :alt="activeShopName"
                class="w-full h-full object-cover"
              >
              <span v-else class="text-xl font-bold text-primary-ink">
                {{ activeShopName ? activeShopName.slice(0, 1) : '' }}<AppIcon v-if="!activeShopName" name="store" class="h-5 w-5" />
              </span>
            </div>
            <div class="min-w-0 flex-1">
              <h2 class="text-base font-bold text-ink truncate">{{ activeShopName || $t('chat.widget_title') }}</h2>
              <div class="flex items-center gap-1.5 mt-1">
                <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span class="text-xs text-ink-muted">{{ connected ? $t('chat.online_subtitle') : $t('chat.connecting') }}</span>
              </div>
              <p v-if="activeShop?.province" class="text-xs text-ink-subtle mt-0.5 truncate">
                <AppIcon name="location" class="h-3 w-3 inline-block align-[-2px] shrink-0" /> {{ activeShop.province }}
              </p>
            </div>
          </div>

          <!-- Multi-shop selector if more than 1 shop exists -->
          <div v-if="shops.length > 1" class="pt-2 border-t border-line">
            <label class="text-[11px] font-semibold text-ink-muted block mb-1">{{ $t('chat.switch_shop') }}</label>
            <select
              :value="selectedShopId"
              class="w-full h-8 text-xs rounded-lg border border-line bg-surface text-ink px-2"
              @change="onSelectShop"
            >
              <option v-for="s in shops" :key="s.shopId" :value="s.shopId">
                {{ s.name }}
              </option>
            </select>
          </div>

          <!-- Quick Action Buttons -->
          <div class="grid grid-cols-2 gap-2 pt-1">
            <NuxtLink
              :to="activeShop?.slug ? `/shop/${activeShop.slug}` : '/'"
              class="btn-secondary h-8 text-xs px-2 justify-center"
            >
              <AppIcon name="store" class="w-3.5 h-3.5 mr-1" />
              {{ $t('chat.visit_shop') }}
            </NuxtLink>
            <a
              v-if="activeShop?.phone"
              :href="`tel:${activeShop.phone}`"
              class="btn-ghost h-8 text-xs px-2 justify-center border border-line"
            >
              <AppIcon name="phone" class="w-3.5 h-3.5 mr-1" />
              {{ $t('chat.call_shop') }}
            </a>
          </div>
        </div>

        <!-- Inquired Product Context Card (Desktop) -->
        <div v-if="askedProduct" class="panel p-3.5 bg-surface border border-line rounded-2xl shadow-xs flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold text-primary-ink uppercase tracking-wider">{{ $t('chat.asking_about') }}</span>
            <button
              type="button"
              class="text-ink-subtle hover:text-ink p-0.5"
              :aria-label="$t('common.close')"
              @click="askedProduct = null"
            >
              <AppIcon name="close" class="w-3.5 h-3.5" />
            </button>
          </div>
          <div class="flex items-center gap-3">
            <div class="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-surface-2 border border-line flex items-center justify-center">
              <img
                v-if="thumb(askedProduct.imageUrl)"
                :src="thumb(askedProduct.imageUrl)!"
                :alt="askedProductName"
                class="w-full h-full object-cover"
              >
              <AppIcon v-else name="image" class="w-6 h-6 text-ink-subtle" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold text-ink line-clamp-2">{{ askedProductName }}</p>
              <p class="text-sm font-bold text-primary-ink tnum mt-0.5">{{ f.money(askedProductPrice) }}</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              class="btn-primary h-8 text-xs px-2 justify-center"
              :disabled="sending"
              @click="sendProductCard"
            >
              <AppIcon name="send" class="w-3 h-3 mr-1" />
              {{ $t('chat.send_product') }}
            </button>
            <NuxtLink
              :to="`/product/${askedProduct.variants[0]?.productId || ''}`"
              class="btn-secondary h-8 text-xs px-2 justify-center"
            >
              {{ $t('chat.view_product') }}
            </NuxtLink>
          </div>
        </div>

        <!-- Customer Session & Tips Info Card -->
        <div class="panel p-3.5 bg-surface border border-line rounded-2xl shadow-xs flex flex-col gap-2.5 text-xs">
          <div class="flex items-center justify-between pb-2 border-b border-line">
            <span class="font-semibold text-ink">{{ $t('chat.chat_tips_title') }}</span>
            <span
              :class="authStore.isAuthenticated ? 'badge-primary' : 'badge-neutral'"
              class="text-[10px] px-2 py-0.5"
            >
              {{ authStore.isAuthenticated ? (authStore.user?.fullName || authStore.user?.username) : $t('chat.guest_badge') }}
            </span>
          </div>

          <div v-if="!authStore.isAuthenticated" class="p-2.5 rounded-xl bg-primary-soft/50 border border-primary/20 text-[11px] text-ink">
            <p class="font-semibold text-primary-ink">{{ $t('chat.guest_session_notice') }}</p>
            <NuxtLink to="/login" class="text-primary hover:underline font-medium inline-block mt-0.5">
              {{ $t('chat.login_to_save_history') }} →
            </NuxtLink>
          </div>

          <ul class="space-y-1.5 text-ink-muted text-[11px] leading-relaxed">
            <li class="flex items-start gap-1.5">
              <AppIcon name="chat" class="h-4 w-4" />
              <span>{{ $t('chat.chat_tip_1') }}</span>
            </li>
            <li class="flex items-start gap-1.5">
              <AppIcon name="truck" class="h-4 w-4" />
              <span>{{ $t('chat.chat_tip_2') }}</span>
            </li>
            <li class="flex items-start gap-1.5">
              <AppIcon name="bolt" class="h-4 w-4" />
              <span>{{ $t('chat.chat_tip_3') }}</span>
            </li>
          </ul>
        </div>
      </aside>

      <!-- Main Chat Area (Full height on mobile, panel on desktop) -->
      <div class="flex-1 min-w-0 flex flex-col h-[100dvh] md:h-full bg-surface md:border md:border-line md:rounded-2xl overflow-hidden md:shadow-xs">
        <!-- Top bar (Mobile Header & Desktop Header) -->
        <header class="px-3.5 py-2.5 bg-primary text-white flex items-center justify-between gap-2.5 shrink-0 shadow-xs z-10">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              class="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 shrink-0 md:hidden"
              :aria-label="$t('common.back')"
              @click="goBack"
            >
              <AppIcon name="back" class="w-5 h-5" />
            </button>
            <div class="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
              <img
                v-if="thumb(activeShop?.logoUrl)"
                :src="thumb(activeShop?.logoUrl)!"
                :alt="activeShopName"
                class="w-full h-full object-cover"
              >
              <span v-else>{{ activeShopName ? activeShopName.slice(0, 1) : '' }}<AppIcon v-if="!activeShopName" name="chat" class="h-4 w-4" /></span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-bold truncate leading-tight">{{ activeShopName || $t('chat.widget_title') }}</p>
              <div class="flex items-center gap-1.5 text-[11px] text-white/85">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span class="truncate">{{ connected ? $t('chat.online_subtitle') : $t('chat.connecting') }}</span>
              </div>
            </div>
          </div>

          <!-- Mobile shop switcher if multiple shops -->
          <select
            v-if="shops.length > 1 && !route.query.shopId"
            :value="selectedShopId"
            aria-label="Shop"
            class="h-7 max-w-[130px] rounded bg-white/20 text-white text-xs font-medium px-1.5 border border-white/25 focus:outline-none md:hidden"
            @change="onSelectShop"
          >
            <option v-for="s in shops" :key="s.shopId" :value="s.shopId" class="text-ink bg-surface">
              {{ s.name }}
            </option>
          </select>
        </header>

        <!-- Product context card on Mobile (or when sidebar product dismissed) -->
        <div v-if="askedProduct" class="md:hidden px-3 py-2 bg-surface border-b border-line flex items-center gap-2.5 shrink-0">
          <div class="w-11 h-11 rounded-lg bg-surface-2 overflow-hidden shrink-0 flex items-center justify-center border border-line">
            <img v-if="thumb(askedProduct.imageUrl)" :src="thumb(askedProduct.imageUrl)!" :alt="askedProductName" class="w-full h-full object-cover">
            <AppIcon v-else name="image" class="w-5 h-5 text-ink-subtle" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[11px] text-ink-muted">{{ $t('chat.asking_about') }}</p>
            <p class="text-xs font-semibold text-ink truncate">{{ askedProductName }}</p>
            <p class="text-xs font-bold text-primary-ink tnum">{{ f.money(askedProductPrice) }}</p>
          </div>
          <button
            type="button"
            class="btn-primary h-8 min-h-0 px-2.5 text-xs shrink-0"
            :disabled="sending"
            @click="sendProductCard"
          >
            {{ $t('chat.send_product') }}
          </button>
        </div>

        <!-- Chat messages container -->
        <div ref="scrollEl" class="flex-1 p-3.5 sm:p-4 overflow-y-auto space-y-2.5 bg-canvas/30">
          <div v-if="loading && !messages.length" class="py-12 flex justify-center">
            <LoadingSpinner />
          </div>
          <div v-else-if="!messages.length" class="text-center py-12 px-4 max-w-sm mx-auto">
            <div class="w-12 h-12 rounded-full bg-primary-soft text-primary-ink mx-auto flex items-center justify-center mb-2">
              <AppIcon name="chat" class="w-6 h-6" />
            </div>
            <p class="text-xs font-medium text-ink-muted leading-relaxed">{{ $t('chat.empty_greeting') }}</p>
          </div>

          <div
            v-for="msg in messages"
            :key="msg.messageId"
            class="flex flex-col"
            :class="msg.senderRole === 'customer' ? 'items-end' : 'items-start'"
          >
            <span v-if="msg.senderRole === 'staff'" class="text-[11px] text-ink-muted mb-0.5 px-1">
              {{ msg.senderName }}
            </span>
            <ChatMessageBubble :body="msg.body" :is-self="msg.senderRole === 'customer'" />
            <div class="flex items-center gap-1.5 mt-0.5 px-1 text-[10px] text-ink-subtle">
              <span>{{ f.time(msg.createdAt) }}</span>
              <span v-if="msg.senderRole === 'customer' && msg.isRead" class="text-primary font-medium">
                · {{ $t('chat.read') }}
              </span>
            </div>
          </div>

          <!-- Staff typing indicator -->
          <div v-if="staffTypingName" class="flex items-center gap-2 text-xs text-ink-muted py-1 px-1">
            <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-surface border border-line shadow-2xs">
              <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 0ms" />
              <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 150ms" />
              <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 300ms" />
            </span>
            <span>{{ $t('chat.staff_typing', { name: staffTypingName }) }}</span>
          </div>
        </div>

        <!-- Quick Prompt Chips -->
        <div v-if="messages.length < 4" class="px-3 pt-2 pb-1.5 bg-surface border-t border-line/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            v-for="prompt in quickPrompts"
            :key="prompt"
            type="button"
            class="text-[11px] px-2.5 py-1 rounded-full bg-surface-2 hover:bg-primary-soft text-ink hover:text-primary-ink border border-line shrink-0 transition-colors"
            @click="send(prompt)"
          >
            {{ prompt }}
          </button>
        </div>

        <!-- Composer -->
        <form
          class="p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] md:pb-2.5 bg-surface border-t border-line flex items-center gap-2 shrink-0"
          @submit.prevent="send()"
        >
          <div class="relative flex-1 min-w-0">
            <input
              v-model="draft"
              type="text"
              maxlength="2000"
              :class="['input-field w-full h-9 text-sm rounded-full pl-4', draft.trim() ? 'pr-4' : 'pr-10']"
              :placeholder="$t('chat.input_placeholder')"
              @input="onInput"
            >
            <label
              v-if="!draft.trim()"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-primary-ink cursor-pointer p-1"
              :class="{ 'opacity-50 pointer-events-none': sending }"
            >
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
            </label>
          </div>
          <button
            type="submit"
            class="btn-primary h-9 w-9 p-0 rounded-full shrink-0 flex items-center justify-center"
            :disabled="!draft.trim() || sending"
            :aria-label="$t('chat.send')"
          >
            <AppIcon name="send" class="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../application/stores/auth';
import { chatRepository } from '../infrastructure/api/ChatRepository';
import { shopRepository } from '../infrastructure/api/ShopRepository';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useChatSocket } from '../composables/useChatSocket';
import { useFormat } from '../composables/useFormat';
import ChatMessageBubble from '../components/shop/ChatMessageBubble.vue';
import { useLocalized } from '../composables/useLocalized';
import { useThumbUrl } from '../composables/useMediaUrl';
import { unitPriceFor, type ProductGroup } from '../domain/models/Catalog';
import type { ChatConversationSummary, ChatMessage } from '../domain/models/Chat';
import type { ShopSummary } from '../domain/models/User';
import { getErrorMessage } from '../utils/errors';

const GUEST_TOKEN_KEY = 'khaidee_guest_chat_token';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const authStore = useAuthStore();
const f = useFormat();
const { pick } = useLocalized();
const thumb = useThumbUrl();

const shops = ref<ShopSummary[]>([]);
const initialShopId = Number(route.query.shopId || 1);
const selectedShopId = ref<number>(initialShopId > 0 ? initialShopId : 1);
const activeShop = computed(() => shops.value.find((s) => s.shopId === selectedShopId.value));
const activeShopName = computed(() => activeShop.value?.name ?? '');
const tokenKeyForShop = (sid: number) => `${GUEST_TOKEN_KEY}_shop_${sid}`;

const askedProduct = ref<ProductGroup | null>(null);
const askedProductName = computed(() => (askedProduct.value ? pick(askedProduct.value.name, askedProduct.value.nameEn) : ''));
const askedProductPrice = computed(() => {
  const v = askedProduct.value?.variants[0];
  return v ? unitPriceFor(v.standardPrice, v.tiers, 1, v.promoPrice, v.memberDiscount) : 0;
});

const quickPrompts = computed(() => [
  t('chat.quick_ask_stock'),
  t('chat.quick_ask_delivery'),
  t('chat.quick_ask_real_photo'),
  t('chat.quick_ask_cod'),
]);

const loading = ref(false);
const sending = ref(false);
const errorMsg = ref('');
const conversation = ref<ChatConversationSummary | null>(null);
const messages = ref<ChatMessage[]>([]);
const guestToken = ref<string | null>(null);
const draft = ref('');
const staffTypingName = ref<string | null>(null);
const scrollEl = ref<HTMLElement | null>(null);
let typingClearTimer: ReturnType<typeof setTimeout> | null = null;

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
  } else {
    void router.push('/');
  }
};

const scrollToBottom = () => {
  void nextTick(() => {
    if (scrollEl.value) {
      scrollEl.value.scrollTop = scrollEl.value.scrollHeight;
    }
  });
};

const { connected, connect, joinConversation, notifyTyping, stopTyping } = useChatSocket({
  onConnect() {
    if (conversation.value) {
      joinConversation(conversation.value.conversationId, guestToken.value);
    }
  },
  onMessage({ conversationId, message }) {
    if (!conversation.value || conversation.value.conversationId !== conversationId) return;
    if (!messages.value.some((m) => m.messageId === message.messageId)) {
      messages.value.push(message);
      scrollToBottom();
    }
    if (message.senderRole === 'staff') {
      staffTypingName.value = null;
      void markAsRead();
    }
  },
  onTyping(payload) {
    if (!conversation.value || payload.conversationId !== conversation.value.conversationId) return;
    if (payload.senderRole !== 'staff') return;
    if (typingClearTimer) clearTimeout(typingClearTimer);
    if (payload.isTyping) {
      staffTypingName.value = payload.senderName;
      scrollToBottom();
      typingClearTimer = setTimeout(() => { staffTypingName.value = null; }, 3000);
    } else {
      staffTypingName.value = null;
    }
  },
  onRead({ conversationId, readerRole }) {
    if (!conversation.value || conversation.value.conversationId !== conversationId) return;
    if (readerRole === 'staff') {
      messages.value = messages.value.map((m) => (m.senderRole === 'customer' ? { ...m, isRead: true } : m));
    }
  },
});

async function loadExistingSession() {
  if (authStore.isStaff) return;
  try {
    const savedToken = localStorage.getItem(tokenKeyForShop(selectedShopId.value))
      || (selectedShopId.value === 1 ? localStorage.getItem(GUEST_TOKEN_KEY) : null);

    loading.value = true;
    errorMsg.value = '';
    const data = await chatRepository.openSession({
      shopId: selectedShopId.value,
      guestToken: savedToken || undefined,
    });
    conversation.value = data.conversation;
    messages.value = data.messages;
    if (data.guestToken) {
      guestToken.value = data.guestToken;
      localStorage.setItem(tokenKeyForShop(selectedShopId.value), data.guestToken);
    }
    connect();
    joinConversation(data.conversation.conversationId, guestToken.value);
    void markAsRead();
    scrollToBottom();
  } catch (err) {
    errorMsg.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
}

function onSelectShop(e: Event) {
  const sid = Number((e.target as HTMLSelectElement).value);
  if (sid > 0 && sid !== selectedShopId.value) {
    selectedShopId.value = sid;
    void loadExistingSession();
  }
}

async function markAsRead() {
  if (!conversation.value) return;
  try {
    await chatRepository.markCustomerRead({
      conversationId: conversation.value.conversationId,
      guestToken: guestToken.value,
    });
  } catch {
    // Ignore read receipt error.
  }
}

function onInput() {
  if (!conversation.value) return;
  notifyTyping(conversation.value.conversationId, guestToken.value ?? undefined);
}

async function send(customBody?: string) {
  const body = (customBody ?? draft.value).trim();
  if (!body || !conversation.value || sending.value) return;

  sending.value = true;
  if (!customBody) {
    draft.value = '';
    stopTyping(conversation.value.conversationId, guestToken.value ?? undefined);
  }
  try {
    const message = await chatRepository.sendCustomerMessage({
      conversationId: conversation.value.conversationId,
      body,
      guestToken: guestToken.value,
    });
    if (!messages.value.some((m) => m.messageId === message.messageId)) {
      messages.value.push(message);
      scrollToBottom();
    }
  } catch (err) {
    if (!customBody) draft.value = body;
    errorMsg.value = getErrorMessage(err);
  } finally {
    sending.value = false;
  }
}

async function sendProductCard() {
  if (!askedProduct.value) return;
  const pid = Number(route.query.productId || askedProduct.value.variants[0]?.productId || 0);
  const img = askedProduct.value.imageUrl || '';
  await send(`[[product|${pid}|${img}|${askedProductName.value}|${f.money(askedProductPrice.value)}]]`);
  askedProduct.value = null;
}

async function onPickImage(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !conversation.value || sending.value) return;
  try {
    const url = await chatRepository.uploadImage(file);
    await send(`[[image|${url}]]`);
  } catch (err) {
    errorMsg.value = getErrorMessage(err);
  }
}

onMounted(async () => {
  const pid = Number(route.query.productId || 0);
  const [shopResult, productResult] = await Promise.allSettled([
    shopRepository.list(),
    pid > 0 ? catalogRepository.getProductFamily(pid) : Promise.resolve(null),
  ]);
  if (shopResult.status === 'fulfilled') {
    shops.value = shopResult.value;
    if (!shops.value.some((s) => s.shopId === selectedShopId.value) && shops.value[0]) {
      selectedShopId.value = shops.value[0].shopId;
    }
  }
  if (productResult.status === 'fulfilled' && productResult.value) {
    askedProduct.value = productResult.value.group;
  }
  void loadExistingSession();
});

onBeforeUnmount(() => {
  if (typingClearTimer) clearTimeout(typingClearTimer);
});
</script>
