import { onBeforeUnmount, ref } from 'vue';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '../application/stores/auth';
import type { ChatConversationSummary, ChatMessage, ChatTypingEvent } from '../domain/models/Chat';

export interface ChatSocketHandlers {
  onMessage?: (payload: { conversationId: number; message: ChatMessage; summary?: Partial<ChatConversationSummary> }) => void;
  onTyping?: (payload: ChatTypingEvent) => void;
  onRead?: (payload: { conversationId: number; readerRole: 'customer' | 'staff' }) => void;
  onConnect?: () => void;
}

const TYPING_STOP_MS = 2200;

/**
 * Connects to the backend Socket.io server (`/api/socket.io`) for real-time live chat,
 * typing indicators ("ກຳລັງພິມ..."), and read receipts.
 */
export function useChatSocket(handlers: ChatSocketHandlers = {}) {
  // Capture Nuxt composables synchronously during setup so `connect()` is safe after `await`.
  const config = useRuntimeConfig();
  const authStore = useAuthStore();
  const authCookie = useCookie<string | null>('auth_token');

  const connected = ref(false);
  let socket: Socket | null = null;
  let typingTimer: ReturnType<typeof setTimeout> | null = null;
  let activeTypingConvId: number | null = null;
  let joinedRoom: { conversationId: number; guestToken?: string } | null = null;

  function resolveSocketConnection() {
    const rawApi = (config.public.apiBaseUrl as string) || 'http://localhost:4000/api';
    try {
      const parsed = new URL(rawApi, import.meta.client ? window.location.origin : 'http://localhost:3000');
      return {
        origin: parsed.origin,
        path: `${parsed.pathname.replace(/\/$/, '')}/socket.io`,
      };
    } catch {
      return { origin: undefined, path: '/api/socket.io' };
    }
  }

  function connect() {
    if (!import.meta.client || socket) return;
    const { origin, path } = resolveSocketConnection();

    socket = io(origin ?? window.location.origin, {
      path,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        const token = authStore.token || authCookie.value;
        cb(token ? { token } : {});
      },
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    });

    socket.on('connect', () => {
      connected.value = true;
      if (joinedRoom) {
        socket?.emit('chat:join', joinedRoom);
      }
      handlers.onConnect?.();
    });

    socket.on('disconnect', () => {
      connected.value = false;
    });

    socket.on('chat:message', (payload) => {
      handlers.onMessage?.(payload);
    });

    socket.on('chat:typing', (payload: ChatTypingEvent) => {
      handlers.onTyping?.(payload);
    });

    socket.on('chat:read', (payload) => {
      handlers.onRead?.(payload);
    });
  }

  function joinConversation(conversationId: number, guestToken?: string | null) {
    joinedRoom = { conversationId, guestToken: guestToken ?? undefined };
    if (!socket) {
      connect();
    } else if (socket.connected) {
      socket.emit('chat:join', joinedRoom);
    }
  }

  function notifyTyping(conversationId: number, senderName?: string) {
    if (!socket || !conversationId) return;
    activeTypingConvId = conversationId;
    socket.emit('chat:typing', { conversationId, isTyping: true, senderName });

    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      stopTyping(conversationId, senderName);
    }, TYPING_STOP_MS);
  }

  function stopTyping(conversationId?: number, senderName?: string) {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    const targetId = conversationId ?? activeTypingConvId;
    if (!socket || !targetId) return;
    socket.emit('chat:typing', { conversationId: targetId, isTyping: false, senderName });
    activeTypingConvId = null;
  }

  function disconnect() {
    stopTyping();
    socket?.disconnect();
    socket = null;
    connected.value = false;
  }

  onBeforeUnmount(() => {
    disconnect();
  });

  return {
    connected,
    connect,
    disconnect,
    joinConversation,
    notifyTyping,
    stopTyping,
  };
}
