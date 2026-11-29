<template>
  <div v-if="!authStore.isStaff && isOpen" class="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 md:bottom-5 md:right-5 z-50 flex flex-col items-end">
    <!-- Chat Window -->
    <div
      class="mb-3 w-[calc(100vw-2.5rem)] sm:w-96 h-[30rem] max-h-[calc(100vh-7rem)] bg-surface border border-line rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      <!-- Header -->
      <div class="px-4 py-3 bg-primary text-white flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <AppIcon name="chat" class="w-4 h-4" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold truncate">
              {{ activeShopName || $t('chat.widget_title') }}
            </p>
            <p class="text-[11px] text-white/85">
              <span>{{ connected ? $t('chat.online_subtitle') : $t('chat.connecting') }}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          class="p-1.5 rounded hover:bg-white/15 text-white/90 hover:text-white"
          :aria-label="$t('common.close')"
          @click="isOpen = false"
        >
          <AppIcon name="close" class="w-4 h-4" />
        </button>
      </div>

      <!-- Product context card when opened from a product page -->
      <div v-if="askedProduct" class="px-3 py-2 bg-surface border-b border-line flex items-center gap-2.5 shrink-0">
        <div class="w-10 h-10 rounded-lg bg-surface-2 overflow-hidden shrink-0 flex items-center justify-center border border-line">
          <img v-if="askedProductThumb" :src="askedProductThumb" :alt="askedProductName" class="w-full h-full object-cover" >
          <AppIcon v-else name="image" class="w-4 h-4 text-ink-subtle" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-ink truncate">{{ askedProductName }}</p>
          <p class="text-xs font-bold text-primary-ink tnum">{{ f.money(askedProductPrice) }}</p>
        </div>
        <button
          type="button"
          class="btn-primary h-7 px-2.5 text-[11px] shrink-0"
          :disabled="sending"
          @click="sendProductCard"
        >
          {{ $t('chat.send_product') }}
        </button>
        <button type="button" class="p-1 text-ink-subtle hover:text-ink" :aria-label="$t('common.close')" @click="askedProduct = null">
          <AppIcon name="close" class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Guest notice bar if not signed in -->
      <div v-if="!authStore.isAuthenticated" class="px-3 py-1 bg-primary-soft/40 border-b border-primary/20 text-[11px] text-ink flex items-center justify-between shrink-0">
        <span>{{ $t('chat.guest_session_notice') }}</span>
        <NuxtLink to="/login" class="text-primary hover:underline font-medium text-[10px]">{{ $t('auth.login') }}</NuxtLink>
      </div>

      <!-- Active Conversation Stream -->
      <div ref="scrollEl" class="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-canvas">
        <div v-if="loading && !messages.length" class="text-center py-8 text-xs text-ink-subtle">
          {{ $t('common.loading') }}
        </div>
        <div v-else-if="!messages.length" class="text-center py-8 px-4">
          <p class="text-xs text-ink-muted">{{ $t('chat.empty_greeting') }}</p>
        </div>

        <div
          v-for="msg in messages"
          :key="msg.messageId"
          class="flex flex-col"
          :class="msg.senderRole === 'customer' ? 'items-end' : 'items-start'"
        >
          <span v-if="msg.senderRole === 'staff'" class="text-[11px] text-ink-subtle mb-0.5 px-1">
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

        <!-- Real-time Staff Typing Indicator ("ພະນັກງານກຳລັງພິມ...") -->
        <div v-if="staffTypingName" class="flex items-center gap-2 text-xs text-ink-muted py-1 px-1">
          <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-surface border border-line">
            <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 0ms" />
            <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 150ms" />
            <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 300ms" />
          </span>
          <span>{{ $t('chat.staff_typing', { name: staffTypingName }) }}</span>
        </div>
      </div>

      <!-- Quick Prompt Chips -->
      <div v-if="messages.length < 4" class="px-2.5 pt-1.5 pb-1 bg-surface border-t border-line/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        <button
          v-for="prompt in quickPrompts"
          :key="prompt"
          type="button"
          class="text-[11px] px-2 py-0.5 rounded-full bg-surface-2 hover:bg-primary-soft text-ink hover:text-primary-ink border border-line shrink-0 transition-colors"
          @click="send(prompt)"
        >
          {{ prompt }}
        </button>
      </div>

      <!-- Composer -->
      <form class="p-2.5 bg-surface border-t border-line flex items-center gap-2 shrink-0" @submit.prevent="send()">
        <div class="relative flex-1 min-w-0">
          <input
            v-model="draft"
            type="text"
            maxlength="2000"
            :class="['input-field w-full h-9 text-sm rounded-full pl-3.5', draft.trim() ? 'pr-3.5' : 'pr-9']"
            :placeholder="$t('chat.input_placeholder')"
            @input="onInput"
          >
          <label
            v-if="!draft.trim()"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-primary-ink cursor-pointer p-1"
            :class="{ 'opacity-50 pointer-events-none': sending }"
          >
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage" >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </label>
        </div>
        <button
          type="submit"
          class="btn-primary h-9 px-3 shrink-0"
          :disabled="!draft.trim() || sending"
          :aria-label="$t('chat.send')"
        >
          <AppIcon name="send" class="w-4 h-4" />
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../application/stores/auth';
import { chatRepository } from '../../infrastructure/api/ChatRepository';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { shopRepository } from '../../infrastructure/api/ShopRepository';
import { useChatSocket } from '../../composables/useChatSocket';
import { useFormat } from '../../composables/useFormat';
import { useLocalized } from '../../composables/useLocalized';
import { useMediaUrl } from '../../composables/useMediaUrl';
import { useShopChat } from '../../composables/useShopChat';
import ChatMessageBubble from './ChatMessageBubble.vue';
import { getErrorMessage } from '../../utils/errors';
import { unitPriceFor, type ProductGroup } from '../../domain/models/Catalog';
import type { ChatConversationSummary, ChatMessage } from '../../domain/models/Chat';
import type { ShopSummary } from '../../domain/models/User';

const GUEST_TOKEN_KEY = 'khaidee_guest_chat_token';

const route = useRoute();
const { t } = useI18n();
const authStore = useAuthStore();
const f = useFormat();

const shops = ref<ShopSummary[]>([]);
const selectedShopId = ref<number>(1);
const activeShopName = computed(() => shops.value.find((s) => s.shopId === selectedShopId.value)?.name ?? '');
const tokenKeyForShop = (sid: number) => `${GUEST_TOKEN_KEY}_shop_${sid}`;

const { pick } = useLocalized();
const media = useMediaUrl();
const { isOpen, targetShopId, targetProductId } = useShopChat();
const askedProduct = ref<ProductGroup | null>(null);
const askedProductName = computed(() => (askedProduct.value ? pick(askedProduct.value.name, askedProduct.value.nameEn) : ''));
const askedProductThumb = computed(() => (askedProduct.value?.imageUrl ? media(askedProduct.value.imageUrl) : null));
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

watch(targetProductId, async (pid) => {
  if (!pid || pid <= 0) {
    askedProduct.value = null;
    return;
  }
  try {
    const res = await catalogRepository.getProductFamily(pid);
    askedProduct.value = res.group;
  } catch {
    askedProduct.value = null;
  }
}, { immediate: true });
watch(targetShopId, (sid) => {
  if (sid && sid > 0 && sid !== selectedShopId.value) {
    selectedShopId.value = sid;
    void loadExistingSession();
  }
});
const loading = ref(false);
const sending = ref(false);
const errorMsg = ref('');

const conversation = ref<ChatConversationSummary | null>(null);
const messages = ref<ChatMessage[]>([]);
const guestToken = ref<string | null>(null);
const draft = ref('');
const unreadCount = ref(0);
const staffTypingName = ref<string | null>(null);
const scrollEl = ref<HTMLElement | null>(null);
let typingClearTimer: ReturnType<typeof setTimeout> | null = null;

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
      if (isOpen.value) {
        void markAsRead();
      } else {
        unreadCount.value += 1;
      }
    }
  },
  onTyping(payload) {
    if (!conversation.value || payload.conversationId !== conversation.value.conversationId) return;
    if (payload.senderRole !== 'staff') return;
    if (typingClearTimer) clearTimeout(typingClearTimer);
    if (payload.isTyping) {
      staffTypingName.value = payload.senderName;
      scrollToBottom();
      typingClearTimer = setTimeout(() => {
        staffTypingName.value = null;
      }, 3000);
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
    const savedToken = localStorage.getItem(tokenKeyForShop(selectedShopId.value)) || (selectedShopId.value === 1 ? localStorage.getItem(GUEST_TOKEN_KEY) : null);

    loading.value = true;
    const data = await chatRepository.openSession({ shopId: selectedShopId.value, guestToken: savedToken || undefined });
    conversation.value = data.conversation;
    messages.value = data.messages;
    unreadCount.value = data.conversation.unreadByCustomer ?? 0;
    if (data.guestToken) {
      guestToken.value = data.guestToken;
      localStorage.setItem(tokenKeyForShop(selectedShopId.value), data.guestToken);
    }
    connect();
    joinConversation(data.conversation.conversationId, guestToken.value);
    scrollToBottom();
  } catch {
    // Guest token expired or removed: let visitor start fresh when they open the widget.
  } finally {
    loading.value = false;
  }
}

async function markAsRead() {
  if (!conversation.value) return;
  unreadCount.value = 0;
  try {
    await chatRepository.markCustomerRead({
      conversationId: conversation.value.conversationId,
      guestToken: guestToken.value,
    });
  } catch {
    // Ignore transient network errors
  }
}

watch(isOpen, async (open) => {
  if (!open) return;
  if (!shops.value.length) {
    shops.value = await shopRepository.list().catch(() => []);
    if (!targetShopId.value) {
      const slug = route.params.slug ? String(route.params.slug) : '';
      const match = slug ? shops.value.find((s) => s.slug === slug) : null;
      if (match) selectedShopId.value = match.shopId;
      else if (shops.value[0]) selectedShopId.value = shops.value[0].shopId;
    }
  }
  if (!conversation.value) {
    void loadExistingSession();
  }
  if (conversation.value && unreadCount.value > 0) {
    void markAsRead();
  }
  scrollToBottom();
});

function onInput() {
  if (!conversation.value) return;
  notifyTyping(conversation.value.conversationId, conversation.value.displayName);
}

async function send(customBody?: string) {
  const body = (customBody ?? draft.value).trim();
  if (!body || !conversation.value || sending.value) return;
  sending.value = true;
  if (!customBody) {
    draft.value = '';
    stopTyping(conversation.value.conversationId, conversation.value.displayName);
  }

  try {
    const msg = await chatRepository.sendCustomerMessage({
      conversationId: conversation.value.conversationId,
      guestToken: guestToken.value,
      body,
    });
    if (!messages.value.some((m) => m.messageId === msg.messageId)) {
      messages.value.push(msg);
    }
    scrollToBottom();
  } catch {
    if (!customBody) draft.value = body;
  } finally {
    sending.value = false;
  }
}

async function sendProductCard() {
  if (!askedProduct.value) return;
  const pid = Number(targetProductId.value || askedProduct.value.variants[0]?.productId || 0);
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

watch(
  () => authStore.isAuthenticated,
  (signedIn) => {
    if (signedIn && !authStore.isStaff && isOpen.value) {
      void loadExistingSession();
    }
  },
);

watch(
  () => route.params.slug,
  (slug) => {
    if (!slug || !shops.value.length) return;
    const match = shops.value.find((s) => s.slug === String(slug));
    if (match && match.shopId !== selectedShopId.value) {
      selectedShopId.value = match.shopId;
      if (isOpen.value) void loadExistingSession();
    }
  },
);

onBeforeUnmount(() => {
  if (typingClearTimer) clearTimeout(typingClearTimer);
});
</script>

