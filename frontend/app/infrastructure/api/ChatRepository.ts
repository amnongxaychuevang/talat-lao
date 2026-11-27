import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { ChatConversationSummary, ChatMessage, ChatRecentOrder } from '../../domain/models/Chat';

type SessionResponse = ApiResponse<{
  conversation: ChatConversationSummary;
  messages: ChatMessage[];
  guestToken: string | null;
}>;

type SendMessageResponse = ApiResponse<{ message: ChatMessage }>;

type ListConversationsResponse = ApiResponse<{
  conversations: ChatConversationSummary[];
  unreadTotal: number;
}>;

type ConversationDetailResponse = ApiResponse<{
  conversation: ChatConversationSummary;
  messages: ChatMessage[];
  recentOrders: ChatRecentOrder[];
}>;

export const chatRepository = {
  async openSession(input?: { shopId?: number; guestToken?: string | null; guestName?: string; guestPhone?: string }) {
    const res = await useApiClient()<SessionResponse>(API_ENDPOINTS.chat.session, {
      method: 'POST',
      body: {
        shopId: input?.shopId || undefined,
        guestToken: input?.guestToken || undefined,
        guestName: input?.guestName || undefined,
        guestPhone: input?.guestPhone || undefined,
      },
    });
    return res.data;
  },

  async sendCustomerMessage(input: { conversationId: number; guestToken?: string | null; body: string }) {
    const res = await useApiClient()<SendMessageResponse>(API_ENDPOINTS.chat.messages, {
      method: 'POST',
      body: input,
    });
    return res.data.message;
  },

  async uploadImage(file: File): Promise<string> {
    const body = new FormData();
    body.append('image', file);
    const res = await useApiClient()<ApiResponse<{ url: string }>>(API_ENDPOINTS.chat.upload, {
      method: 'POST',
      body,
    });
    return res.data.url;
  },

  async markCustomerRead(input: { conversationId: number; guestToken?: string | null }) {
    await useApiClient()(API_ENDPOINTS.chat.read, {
      method: 'POST',
      body: input,
    });
  },

  async listConversations(search?: string) {
    const res = await useApiClient()<ListConversationsResponse>(withQuery(API_ENDPOINTS.chat.conversations, { search }));
    return res.data;
  },

  async getConversation(conversationId: number) {
    const res = await useApiClient()<ConversationDetailResponse>(path(API_ENDPOINTS.chat.conversation, { id: conversationId }));
    return res.data;
  },

  async sendStaffMessage(conversationId: number, body: string) {
    const res = await useApiClient()<SendMessageResponse>(path(API_ENDPOINTS.chat.staffMessages, { id: conversationId }), {
      method: 'POST',
      body: { body },
    });
    return res.data.message;
  },

  async markStaffRead(conversationId: number) {
    await useApiClient()(path(API_ENDPOINTS.chat.staffRead, { id: conversationId }), {
      method: 'POST',
    });
  },
};

