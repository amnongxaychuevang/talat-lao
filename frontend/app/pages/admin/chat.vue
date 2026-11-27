<template>
  <div class="flex flex-col gap-4 page-enter">
    <!-- Main 3-Pane Chat Workspace -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[36rem] h-[calc(100vh-8.5rem)]">
      <!-- Left Pane: Conversations List -->
      <div
        class="lg:col-span-4 panel flex-col overflow-hidden"
        :class="mobileView === 'list' ? 'flex' : 'hidden lg:flex'"
      >
        <div class="p-3 border-b border-line">
          <SearchInput v-model="search" block :placeholder="$t('chat.search_placeholder')" />
        </div>

        <div class="flex-1 overflow-y-auto divide-y divide-line">
          <div v-if="loadingList && !conversations.length" class="p-6 text-center text-xs text-ink-subtle">
            {{ $t('common.loading') }}
          </div>
          <div v-else-if="!conversations.length" class="p-6 text-center text-xs text-ink-subtle">
            {{ $t('chat.no_conversations') }}
          </div>

          <button
            v-for="c in conversations"
            :key="c.conversationId"
            type="button"
            class="w-full text-left px-3.5 py-3 hover:bg-surface-2 transition-colors flex items-start justify-between gap-2"
            :class="activeId === c.conversationId ? 'bg-primary-soft/60 ring-1 ring-inset ring-primary/20' : ''"
            @click="selectConversation(c.conversationId, true)"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-semibold text-sm text-ink truncate">{{ c.displayName }}</span>
                <span
                  class="badge text-[10px] py-0 px-1.5"
                  :class="c.isMember ? 'badge-info' : 'badge-neutral'"
                >
                  {{ c.isMember ? $t('role.customer') : $t('order.guest') }}
                </span>
              </div>
              <p v-if="c.phone" class="text-[11px] text-ink-subtle tnum">{{ c.phone }}</p>

              <!-- Live typing preview right inside the conversation list -->
              <p
                v-if="typingByConv[c.conversationId]"
                class="text-xs text-primary font-medium mt-1 flex items-center gap-1"
              >
                <span class="inline-block w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                {{ $t('chat.customer_typing') }}
              </p>
              <p v-else class="text-xs text-ink-muted truncate mt-1">
                {{ c.lastMessageText || $t('chat.no_messages_yet') }}
              </p>
            </div>

            <div class="flex flex-col items-end gap-1.5 shrink-0">
              <span v-if="c.lastMessageAt" class="text-[11px] text-ink-subtle tnum">
                {{ f.time(c.lastMessageAt) }}
              </span>
              <span
                v-if="c.unreadByStaff && c.unreadByStaff > 0"
                class="min-w-[20px] h-5 px-1.5 rounded-full bg-danger text-white text-xs font-bold leading-5 text-center tnum"
              >
                {{ c.unreadByStaff }}
              </span>
            </div>
          </button>
        </div>
      </div>

      <!-- Center Pane: Active Conversation Messages -->
      <div
        class="lg:col-span-5 panel flex-col overflow-hidden"
        :class="mobileView === 'chat' ? 'flex' : 'hidden lg:flex'"
      >
        <template v-if="activeConv">
          <!-- Thread Header -->
          <div class="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-surface">
            <div class="flex items-center gap-2 min-w-0">
              <button
                type="button"
                class="btn-ghost px-2 h-8 lg:hidden shrink-0"
                :aria-label="$t('common.back')"
                @click="mobileView = 'list'"
              >
                <AppIcon name="back" class="h-4 w-4" />
              </button>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <h2 class="text-sm font-bold text-ink truncate">{{ activeConv.displayName }}</h2>
                  <span
                    v-if="activeConv.discountPercent"
                    class="badge badge-success text-[10px]"
                  >
                    {{ $t('customer.discount_badge', { percent: activeConv.discountPercent }) }}
                  </span>
                </div>
                <p class="text-xs text-ink-subtle tnum">{{ activeConv.phone || '—' }}</p>
              </div>
            </div>
            <button
              type="button"
              class="btn-secondary h-8 px-2.5 text-xs lg:hidden shrink-0"
              @click="mobileView = 'info'"
            >
              <AppIcon name="user" class="h-3.5 w-3.5" />
              <span>{{ $t('customer.profile') }}</span>
            </button>
          </div>

          <!-- Message Stream -->
          <div ref="scrollEl" class="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas">
            <div v-if="loadingDetail" class="text-center py-8 text-xs text-ink-subtle">
              {{ $t('common.loading') }}
            </div>
            <div v-else-if="!messages.length" class="text-center py-8 text-xs text-ink-subtle">
              {{ $t('chat.no_messages_yet') }}
            </div>

            <div
              v-for="msg in messages"
              :key="msg.messageId"
              class="flex flex-col"
              :class="msg.senderRole === 'staff' ? 'items-end' : 'items-start'"
            >
              <span class="text-[11px] text-ink-subtle mb-0.5 px-1">
                {{ msg.senderName }}
              </span>
              <ChatMessageBubble :body="msg.body" :is-self="msg.senderRole === 'staff'" />
              <div class="flex items-center gap-1.5 mt-0.5 px-1 text-[10px] text-ink-subtle">
                <span>{{ f.dateTime(msg.createdAt) }}</span>
                <span v-if="msg.senderRole === 'staff' && msg.isRead" class="text-primary font-medium">
                  · {{ $t('chat.read') }}
                </span>
              </div>
            </div>

            <!-- Live Customer Typing Indicator ("ລູກຄ້າກຳລັງພິມ...") -->
            <div v-if="activeId && typingByConv[activeId]" class="flex items-center gap-2 text-xs text-ink-muted py-1 px-1">
              <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-surface border border-line">
                <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 0ms" />
                <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 150ms" />
                <span class="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style="animation-delay: 300ms" />
              </span>
              <span>{{ $t('chat.customer_typing_named', { name: typingByConv[activeId] }) }}</span>
            </div>
          </div>

          <!-- Staff Reply Composer -->
          <form class="p-3 bg-surface border-t border-line flex items-center gap-2" @submit.prevent="sendReply()">
            <label
              class="btn-secondary h-9 w-9 p-0 shrink-0 cursor-pointer"
              :class="{ 'opacity-50 pointer-events-none': sending }"
            >
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage" >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
            </label>
            <input
              v-model="replyText"
              type="text"
              maxlength="2000"
              class="input-field flex-1"
              :placeholder="$t('chat.reply_placeholder')"
              @input="onStaffTyping"
            >
            <button
              type="submit"
              class="btn-primary px-4 shrink-0"
              :disabled="!replyText.trim() || sending"
            >
              <AppIcon name="send" class="w-4 h-4" />
              <span>{{ $t('chat.send') }}</span>
            </button>
          </form>
        </template>

        <div v-else class="flex-1 flex flex-col items-center justify-center p-6 text-center text-ink-subtle">
          <AppIcon name="chat" class="w-10 h-10 mb-2 opacity-40" />
          <p class="text-sm">{{ $t('chat.select_prompt') }}</p>
        </div>
      </div>

      <!-- Right Pane: Customer Profile & Recent Orders Context -->
      <div
        class="lg:col-span-3 panel p-4 flex-col gap-4 overflow-y-auto"
        :class="mobileView === 'info' ? 'flex' : 'hidden lg:flex'"
      >
        <div class="flex items-center justify-between pb-2 border-b border-line lg:hidden">
          <button type="button" class="btn-ghost px-2 h-8 text-xs" @click="mobileView = 'chat'">
            <AppIcon name="back" class="h-4 w-4" />
            <span>{{ activeConv?.displayName || $t('common.back') }}</span>
          </button>
        </div>
        <template v-if="activeConv">
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-ink-subtle mb-2">
              {{ $t('customer.profile') }}
            </h3>
            <div class="p-3 rounded-lg bg-surface-2 space-y-1.5 text-sm">
              <p class="font-semibold text-ink">{{ activeConv.displayName }}</p>
              <p class="text-xs text-ink-muted tnum">{{ activeConv.phone || '—' }}</p>
              <div class="pt-1 flex flex-wrap gap-1.5">
                <span class="badge" :class="activeConv.isMember ? 'badge-info' : 'badge-neutral'">
                  {{ activeConv.isMember ? $t('role.customer') : $t('order.guest') }}
                </span>
                <span v-if="activeConv.discountPercent" class="badge badge-success">
                  {{ $t('customer.discount_badge', { percent: activeConv.discountPercent }) }}
                </span>
              </div>
            </div>
          </div>

          <div class="flex-1">
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                {{ $t('customer.orders') }} ({{ recentOrders.length }})
              </h3>
              <NuxtLink
                v-if="activeConv.phone"
                :to="{ path: '/admin/orders', query: { search: activeConv.phone } }"
                class="text-xs text-primary hover:underline"
              >
                {{ $t('dashboard.see_all') }}
              </NuxtLink>
            </div>

            <div v-if="!recentOrders.length" class="text-xs text-ink-subtle py-4 text-center border border-dashed border-line rounded-lg">
              {{ $t('order.none') }}
            </div>
            <div v-else class="space-y-2">
              <NuxtLink
                v-for="o in recentOrders"
                :key="o.orderId"
                :to="{ path: '/admin/orders', query: { search: o.orderNo } }"
                class="block p-2.5 rounded-lg border border-line hover:bg-surface-2 transition-colors"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-ink tnum">{{ o.orderNo }}</span>
                  <span class="badge text-[10px]" :class="statusBadge(o.status)">
                    {{ $t(`orderStatus.${o.status}`) }}
                  </span>
                </div>
                <div class="flex items-center justify-between mt-1 text-xs text-ink-muted">
                  <span>{{ f.date(o.createdAt) }}</span>
                  <span class="font-semibold text-ink tnum">{{ f.money(o.totalAmount) }}</span>
                </div>
              </NuxtLink>
            </div>
          </div>
        </template>

        <div v-else class="flex-1 flex items-center justify-center text-xs text-ink-subtle text-center">
          {{ $t('chat.customer_info_hint') }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useAuthStore } from '../../application/stores/auth';
import { chatRepository } from '../../infrastructure/api/ChatRepository';
import { useChatSocket } from '../../composables/useChatSocket';
import { useFormat } from '../../composables/useFormat';
import ChatMessageBubble from '../../components/shop/ChatMessageBubble.vue';
import { ACTIVITY_EVENT } from '../../composables/useOrderAlerts';
import type { ChatConversationSummary, ChatMessage, ChatRecentOrder } from '../../domain/models/Chat';
import type { OrderStatus } from '../../domain/models/Order';

definePageMeta({ layout: 'admin' });

const authStore = useAuthStore();
const mobileView = ref<'list' | 'chat' | 'info'>('list');
const f = useFormat();

const search = ref('');
const loadingList = ref(false);
const loadingDetail = ref(false);
const sending = ref(false);

const conversations = ref<ChatConversationSummary[]>([]);
const activeId = ref<number | null>(null);
const activeConv = ref<ChatConversationSummary | null>(null);
const messages = ref<ChatMessage[]>([]);
const recentOrders = ref<ChatRecentOrder[]>([]);
const replyText = ref('');
const scrollEl = ref<HTMLElement | null>(null);

// Map of conversationId -> customer name currently typing
const typingByConv = reactive<Record<number, string | null>>({});
const typingTimers = new Map<number, ReturnType<typeof setTimeout>>();

const scrollToBottom = () => {
  void nextTick(() => {
    if (scrollEl.value) {
      scrollEl.value.scrollTop = scrollEl.value.scrollHeight;
    }
  });
};

const statusBadge = (s: OrderStatus) => {
  if (s === 'paid' || s === 'confirmed' || s === 'packed' || s === 'shipped') return 'badge-success';
  if (s === 'pending_payment') return 'badge-warning';
  return 'badge-danger';
};

const { connect, joinConversation, notifyTyping, stopTyping } = useChatSocket({
  onConnect() {
    if (activeId.value) {
      joinConversation(activeId.value);
    }
  },
  onMessage({ conversationId, message }) {
    if (message.senderRole === 'customer') {
      typingByConv[conversationId] = null;
    }
    if (activeId.value === conversationId) {
      if (!messages.value.some((m) => m.messageId === message.messageId)) {
        messages.value.push(message);
        scrollToBottom();
      }
      if (message.senderRole === 'customer') {
        void markStaffRead(conversationId);
      }
    }
    void loadConversations();
    window.dispatchEvent(new Event(ACTIVITY_EVENT));
  },
  onTyping(payload) {
    if (payload.senderRole !== 'customer') return;
    const prevTimer = typingTimers.get(payload.conversationId);
    if (prevTimer) clearTimeout(prevTimer);

    if (payload.isTyping) {
      typingByConv[payload.conversationId] = payload.senderName;
      if (activeId.value === payload.conversationId) scrollToBottom();
      const t = setTimeout(() => {
        typingByConv[payload.conversationId] = null;
      }, 3000);
      typingTimers.set(payload.conversationId, t);
    } else {
      typingByConv[payload.conversationId] = null;
    }
  },
  onRead({ conversationId, readerRole }) {
    if (activeId.value === conversationId && readerRole === 'customer') {
      messages.value = messages.value.map((m) => (m.senderRole === 'staff' ? { ...m, isRead: true } : m));
    }
  },
});

async function loadConversations() {
  loadingList.value = true;
  try {
    const data = await chatRepository.listConversations(search.value);
    conversations.value = data.conversations;
    if (!activeId.value && data.conversations.length > 0) {
      void selectConversation(data.conversations[0]!.conversationId);
    }
  } finally {
    loadingList.value = false;
  }
}

async function selectConversation(conversationId: number, openMobile = false) {
  activeId.value = conversationId;
  if (openMobile) mobileView.value = 'chat';
  loadingDetail.value = true;
  try {
    const data = await chatRepository.getConversation(conversationId);
    activeConv.value = data.conversation;
    messages.value = data.messages;
    recentOrders.value = data.recentOrders;
    joinConversation(conversationId);
    scrollToBottom();

    if (data.conversation.unreadByStaff && data.conversation.unreadByStaff > 0) {
      await markStaffRead(conversationId);
    }
  } finally {
    loadingDetail.value = false;
  }
}

async function markStaffRead(conversationId: number) {
  try {
    await chatRepository.markStaffRead(conversationId);
    const target = conversations.value.find((c) => c.conversationId === conversationId);
    if (target) target.unreadByStaff = 0;
    window.dispatchEvent(new Event(ACTIVITY_EVENT));
  } catch {
    // Ignore transient errors
  }
}

function onStaffTyping() {
  if (!activeId.value) return;
  const staffName = authStore.user?.fullName || authStore.user?.username || 'Staff';
  notifyTyping(activeId.value, staffName);
}

async function sendReply(customBody?: string) {
  const body = (customBody ?? replyText.value).trim();
  if (!body || !activeId.value || sending.value) return;
  const convId = activeId.value;
  const staffName = authStore.user?.fullName || authStore.user?.username || 'Staff';

  sending.value = true;
  if (!customBody) {
    replyText.value = '';
    stopTyping(convId, staffName);
  }

  try {
    const msg = await chatRepository.sendStaffMessage(convId, body);
    if (!messages.value.some((m) => m.messageId === msg.messageId)) {
      messages.value.push(msg);
    }
    scrollToBottom();
    void loadConversations();
  } catch {
    if (!customBody) replyText.value = body;
  } finally {
    sending.value = false;
  }
}

async function onPickImage(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !activeId.value || sending.value) return;
  try {
    const url = await chatRepository.uploadImage(file);
    await sendReply(`[[image|${url}]]`);
  } catch {
    // Ignore transient upload error.
  }
}

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void loadConversations(), 300);
});

onMounted(() => {
  connect();
  void loadConversations();
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
  typingTimers.forEach((t) => clearTimeout(t));
  typingTimers.clear();
});
</script>

