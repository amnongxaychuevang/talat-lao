import type { OrderStatus } from './Order';

export type ChatSenderRole = 'customer' | 'staff';

export interface ChatMessage {
  messageId: number;
  conversationId: number;
  senderRole: ChatSenderRole;
  senderUserId: number | null;
  senderName: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatConversationSummary {
  conversationId: number;
  customerId: number | null;
  displayName: string;
  phone: string | null;
  isMember?: boolean;
  discountPercent?: number | null;
  lastMessageText?: string | null;
  lastMessageAt?: string;
  unreadByStaff?: number;
  unreadByCustomer?: number;
}

export interface ChatRecentOrder {
  orderId: number;
  orderNo: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
}

export interface ChatTypingEvent {
  conversationId: number;
  senderRole: ChatSenderRole;
  senderName: string;
  isTyping: boolean;
}

