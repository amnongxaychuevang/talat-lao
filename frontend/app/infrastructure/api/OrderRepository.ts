import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { BillUpdateInput, CheckoutInput, Order, OrderActivity, OrderStatus, PosOrderInput, ReturnInput } from '../../domain/models/Order';

type OrderResponse = ApiResponse<{ order: Order }>;

export const orderRepository = {
  // ─── Shop ─────────────────────────────────────────────
  /**
   * Guest or signed-in checkout; the server prices the cart and adds shipping. A cart from several
   * shops comes back as one bill per shop (all placed together, in the order of the shops in the cart).
   */
  async checkout(input: CheckoutInput) {
    const res = await useApiClient()<ApiResponse<{ order: Order; orders?: Order[] }>>(API_ENDPOINTS.orders.create, { method: 'POST', body: input });
    return res.data.orders ?? [res.data.order];
  },

  /** A guest finds their order by order number + phone. */
  async track(orderNo: string, phone: string) {
    const res = await useApiClient()<OrderResponse>(withQuery(API_ENDPOINTS.orders.track, { orderNo, phone }));
    return res.data.order;
  },

  /** The customer cancels their own unpaid bill; a guest proves it is theirs with the phone. */
  async cancelMyOrder(orderId: number) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.cancel, { id: orderId }), { method: 'POST' });
    return res.data.order;
  },

  async cancelGuestOrder(orderNo: string, phone: string) {
    const res = await useApiClient()<OrderResponse>(API_ENDPOINTS.orders.trackCancel, { method: 'POST', body: { orderNo, phone } });
    return res.data.order;
  },

  async updateGuestDelivery(input: {
    orderNo: string;
    phone: string;
    courier: string;
    recipientName: string;
    contactPhone?: string;
    destinationBranch?: string;
    shippingAddress: string;
  }) {
    const res = await useApiClient()<OrderResponse>(API_ENDPOINTS.orders.trackDelivery, { method: 'PUT', body: input });
    return res.data.order;
  },

  async uploadGuestSlip(orderNo: string, phone: string, file: File) {
    const form = new FormData();
    form.append('orderNo', orderNo);
    form.append('phone', phone);
    form.append('slip', file);
    const res = await useApiClient()<OrderResponse>(API_ENDPOINTS.orders.trackSlip, { method: 'POST', body: form });
    return res.data.order;
  },

  async getMyOrders(params: ListParams & { status?: OrderStatus } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'orders', Order>>>(withQuery(API_ENDPOINTS.orders.my, params));
    return res.data;
  },

  async uploadSlip(orderId: number, file: File) {
    const form = new FormData();
    form.append('slip', file);
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.slip, { id: orderId }), { method: 'POST', body: form });
    return res.data.order;
  },

  // ─── Back office ──────────────────────────────────────
  async getOrders(params: ListParams & { status?: OrderStatus; slipStatus?: string; codPending?: '1' } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'orders', Order>>>(withQuery(API_ENDPOINTS.orders.list, params));
    return res.data;
  },

  /** New online orders, slips and bills to pack since `since` (server time). */
  async getActivity(since?: string) {
    const res = await useApiClient()<ApiResponse<OrderActivity>>(withQuery(API_ENDPOINTS.orders.activity, { since }));
    return res.data;
  },

  async getStatusCounts() {
    const res = await useApiClient()<ApiResponse<{ counts: Partial<Record<OrderStatus, number>> }>>(API_ENDPOINTS.orders.statusCounts);
    return res.data.counts;
  },

  async getOrder(orderId: number) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.detail, { id: orderId }));
    return res.data.order;
  },

  async createPosOrder(input: PosOrderInput) {
    const res = await useApiClient()<OrderResponse>(API_ENDPOINTS.orders.pos, { method: 'POST', body: input });
    return res.data.order;
  },

  /** Admin: the courier handed over the cash of this delivered COD parcel. */
  async collectCod(orderId: number) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.codCollected, { id: orderId }), { method: 'POST' });
    return res.data.order;
  },

  /** Goods back after delivery (admin): restock or write off per line, refund recorded. */
  async createReturn(orderId: number, input: ReturnInput) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.returns, { id: orderId }), { method: 'POST', body: input });
    return res.data.order;
  },

  async updateBill(orderId: number, input: BillUpdateInput) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.detail, { id: orderId }), { method: 'PUT', body: input });
    return res.data.order;
  },

  /** `refund`: cancelling a paid bill, how much goes back (default: all) and why. */
  async changeStatus(orderId: number, status: OrderStatus, trackingNo?: string, refund?: { refundAmount: number; refundNote?: string }) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.status, { id: orderId }), { method: 'PATCH', body: { status, trackingNo, ...refund } });
    return res.data.order;
  },

  async deleteOrder(orderId: number) {
    await useApiClient()(path(API_ENDPOINTS.orders.detail, { id: orderId }), { method: 'DELETE' });
  },

  async rejectSlip(orderId: number, reason?: string) {
    const res = await useApiClient()<OrderResponse>(path(API_ENDPOINTS.orders.slipReject, { id: orderId }), { method: 'POST', body: { reason } });
    return res.data.order;
  },

  /** The slip is private (it shows bank details), so it is fetched with the token and shown as a blob URL. */
  async getSlipObjectUrl(orderId: number) {
    const blob = await useApiClient()<Blob>(path(API_ENDPOINTS.orders.slip, { id: orderId }), { responseType: 'blob' });
    return URL.createObjectURL(blob);
  },
};
