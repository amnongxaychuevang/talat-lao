import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { ShopSummary } from '../../domain/models/User';
import type {
  DisputeReason, DisputeStatus, DisputeSummary, DisputeThread, KycDocType, KycStatus, ProductReport, RatingSummary,
  ReportReason, ReportStatus, ShopKyc, ShopReviewItem,
} from '../../domain/models/Trust';

const blobUrl = async (url: string) => URL.createObjectURL(await useApiClient()<Blob>(url, { responseType: 'blob' }));

export type PendingShop = ShopSummary & { kycStatus: KycStatus | null; kycRejectReason: string | null };

// Trust & safety: identity checks, shop reviews, product reports, order complaints.
export const trustRepository = {
  // ─── Shop identity check (KYC) ─────────────────────────
  async getPendingShops() {
    return (await useApiClient()<ApiResponse<{ shops: PendingShop[] }>>(API_ENDPOINTS.shops.minePending)).data.shops;
  },

  async getKyc(shopId: number) {
    return (await useApiClient()<ApiResponse<{ kyc: ShopKyc | null }>>(path(API_ENDPOINTS.kyc.ofShop, { id: shopId }))).data.kyc;
  },

  async submitKyc(shopId: number, input: { docType: KycDocType; docNumber: string; fullName: string; front: File; back?: File | null; selfie?: File | null }) {
    const form = new FormData();
    form.append('docType', input.docType);
    form.append('docNumber', input.docNumber);
    form.append('fullName', input.fullName);
    form.append('front', input.front);
    if (input.back) form.append('back', input.back);
    if (input.selfie) form.append('selfie', input.selfie);
    return (await useApiClient()<ApiResponse<{ kyc: ShopKyc }>>(path(API_ENDPOINTS.kyc.ofShop, { id: shopId }), { method: 'POST', body: form })).data.kyc;
  },

  kycImageUrl: (shopId: number, which: 'front' | 'back' | 'selfie') => blobUrl(path(API_ENDPOINTS.kyc.image, { id: shopId, which })),

  async listKyc(q: { status?: KycStatus | ''; search?: string; page?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ items: ShopKyc[]; total: number; page: number; limit: number; pending: number }>>(
      withQuery(API_ENDPOINTS.kyc.list, { status: q.status || undefined, search: q.search || undefined, page: q.page ?? 1 }),
    );
    return res.data;
  },

  async approveKyc(shopId: number) {
    return (await useApiClient()<ApiResponse<{ kyc: ShopKyc }>>(path(API_ENDPOINTS.kyc.approve, { id: shopId }), { method: 'PATCH' })).data.kyc;
  },

  async rejectKyc(shopId: number, reason: string) {
    return (await useApiClient()<ApiResponse<{ kyc: ShopKyc }>>(path(API_ENDPOINTS.kyc.reject, { id: shopId }), { method: 'PATCH', body: { reason } })).data.kyc;
  },

  // ─── Shop reviews ──────────────────────────────────────
  async getShopReviews(shopId: number, page = 1) {
    const res = await useApiClient()<ApiResponse<{ summary: RatingSummary; reviews: ShopReviewItem[]; total: number; page: number; limit: number }>>(
      withQuery(path(API_ENDPOINTS.shopReviews.ofShop, { id: shopId }), { page }),
    );
    return res.data;
  },

  async getMyShopReview(orderId: number) {
    return (await useApiClient()<ApiResponse<{ review: ShopReviewItem | null }>>(path(API_ENDPOINTS.shopReviews.ofOrder, { id: orderId }))).data.review;
  },

  async saveShopReview(orderId: number, input: { rating: number; comment?: string }) {
    return (await useApiClient()<ApiResponse<{ review: ShopReviewItem }>>(path(API_ENDPOINTS.shopReviews.ofOrder, { id: orderId }), { method: 'PUT', body: input })).data.review;
  },

  async listShopReviews(q: { unanswered?: boolean; page?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ reviews: ShopReviewItem[]; total: number; page: number; limit: number }>>(
      withQuery(API_ENDPOINTS.shopReviews.list, { unanswered: q.unanswered ? 1 : undefined, page: q.page ?? 1 }),
    );
    return res.data;
  },

  async replyShopReview(reviewId: number, reply: string) {
    return (await useApiClient()<ApiResponse<{ review: ShopReviewItem }>>(path(API_ENDPOINTS.shopReviews.reply, { id: reviewId }), { method: 'PATCH', body: { reply } })).data.review;
  },

  async setShopReviewHidden(reviewId: number, isHidden: boolean) {
    return (await useApiClient()<ApiResponse<{ review: ShopReviewItem }>>(path(API_ENDPOINTS.shopReviews.hidden, { id: reviewId }), { method: 'PATCH', body: { isHidden } })).data.review;
  },

  // ─── Product reports ───────────────────────────────────
  async reportProduct(productId: number, input: { reason: ReportReason; detail?: string; email?: string }) {
    await useApiClient()(path(API_ENDPOINTS.productReports.create, { id: productId }), { method: 'POST', body: input });
  },

  async listReports(q: { status?: ReportStatus | ''; search?: string; page?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ reports: ProductReport[]; total: number; page: number; limit: number; open: number }>>(
      withQuery(API_ENDPOINTS.productReports.list, { status: q.status || undefined, search: q.search || undefined, page: q.page ?? 1 }),
    );
    return res.data;
  },

  async dismissReport(reportId: number, resolution?: string) {
    await useApiClient()(path(API_ENDPOINTS.productReports.dismiss, { id: reportId }), { method: 'PATCH', body: { resolution } });
  },

  async takeDown(reportId: number, resolution: string) {
    await useApiClient()(path(API_ENDPOINTS.productReports.takeDown, { id: reportId }), { method: 'PATCH', body: { resolution } });
  },

  async unblockProduct(productId: number) {
    await useApiClient()(path(API_ENDPOINTS.productReports.unblock, { id: productId }), { method: 'PATCH' });
  },

  // ─── Order complaints ──────────────────────────────────
  async openDispute(orderId: number, input: { reason: DisputeReason; message: string; image?: File | null }) {
    const form = new FormData();
    form.append('reason', input.reason);
    form.append('message', input.message);
    if (input.image) form.append('image', input.image);
    return (await useApiClient()<ApiResponse<{ dispute: DisputeSummary }>>(path(API_ENDPOINTS.disputes.open, { id: orderId }), { method: 'POST', body: form })).data.dispute;
  },

  async myDisputes() {
    return (await useApiClient()<ApiResponse<{ disputes: DisputeSummary[] }>>(API_ENDPOINTS.disputes.mine)).data.disputes;
  },

  async listDisputes(q: { status?: DisputeStatus | ''; page?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ disputes: DisputeSummary[]; total: number; page: number; limit: number; waiting: number }>>(
      withQuery(API_ENDPOINTS.disputes.list, { status: q.status || undefined, page: q.page ?? 1 }),
    );
    return res.data;
  },

  async getDispute(disputeId: number) {
    return (await useApiClient()<ApiResponse<DisputeThread>>(path(API_ENDPOINTS.disputes.detail, { id: disputeId }))).data;
  },

  async sendDisputeMessage(disputeId: number, body: string, image?: File | null) {
    const form = new FormData();
    form.append('body', body);
    if (image) form.append('image', image);
    await useApiClient()(path(API_ENDPOINTS.disputes.messages, { id: disputeId }), { method: 'POST', body: form });
  },

  async moveDispute(disputeId: number, action: 'escalate' | 'cancel' | 'resolve', note?: string) {
    const url = path(API_ENDPOINTS.disputes[action], { id: disputeId });
    await useApiClient()(url, { method: 'POST', body: { note: note || undefined } });
  },

  disputeImageUrl: (disputeId: number, messageId: number) => blobUrl(path(API_ENDPOINTS.disputes.image, { id: disputeId, messageId })),
};
