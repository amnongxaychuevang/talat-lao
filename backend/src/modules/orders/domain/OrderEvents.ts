import type { OrderStatus } from '../../../domain/orderRules';

export const ORDER_EVENTS = {
  STATUS_CHANGED: 'orders.status_changed',
  CREATED: 'orders.created',
} as const;

export interface OrderStatusChangedEvent {
  orderId: number;
  orderNo: string;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  changedBy: number;
  occurredAt: Date;
}

export interface OrderCreatedEvent {
  orderId: number;
  orderNo: string;
  customerId: number | null;
  totalAmount: number;
  occurredAt: Date;
}
