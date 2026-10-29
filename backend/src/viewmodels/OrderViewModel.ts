import { OrderStatus, Courier } from "../models/Order";
import { OrderItemStatus } from "../models/OrderItem";

export interface OrderItemDTO {
  productId: number;
  qty: number;
}

export interface CreateOrderDTO {
  shippingAddress: string;
  courier: Courier;
  note?: string;
  items: OrderItemDTO[];
}

export interface CreatePOSOrderDTO {
  customerId?: number;
  discount?: number;
  note?: string;
  items: OrderItemDTO[];
}

export interface UpdateOrderStatusDTO {
  status: OrderStatus;
  trackingNo?: string;
}

export interface OrderItemResponseViewModel {
  id: number;
  productId: number;
  productName: string;
  productSku: string;
  qty: number;
  unitPrice: number;
  status: OrderItemStatus;
}

export interface OrderResponseViewModel {
  id: number;
  orderNo: string;
  status: OrderStatus;
  shippingAddress: string;
  courier: Courier;
  trackingNo?: string;
  shippingCost: number;
  totalAmount: number;
  discount: number;
  note?: string;
  slipVerified: boolean;
  createdAt: Date;
  customer?: {
    id: number;
    username: string;
  };
  items: OrderItemResponseViewModel[];
}
