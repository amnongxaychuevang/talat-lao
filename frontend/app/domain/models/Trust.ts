// Trust & safety: shop identity checks (KYC), shop reviews, product reports and order complaints.
// Rules match backend/src/domain/disputes.ts and the trust module.

export type KycStatus = 'pending' | 'approved' | 'rejected';
export type KycDocType = 'id_card' | 'passport';

export interface ShopKyc {
  kycId: number;
  shopId: number;
  shopName: string | null;
  shopSlug: string | null;
  shopActive: boolean | null;
  docType: KycDocType;
  docNumber: string;
  fullName: string;
  hasBack: boolean;
  hasSelfie: boolean;
  status: KycStatus;
  rejectReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export const KYC_STATUS_TONE: Record<KycStatus, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
};

export interface ShopReviewItem {
  reviewId: number;
  rating: number;
  comment: string | null;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  reviewer: string;
  // Back office only:
  shopId?: number;
  shopName?: string | null;
  orderId?: number;
  orderNo?: string | null;
  isHidden?: boolean;
}

export interface RatingSummary {
  average: number | null;
  count: number;
}

export const REPORT_REASONS = ['counterfeit', 'illegal', 'prohibited', 'misleading', 'scam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = 'open' | 'dismissed' | 'actioned';

export interface ProductReport {
  reportId: number;
  productId: number;
  productName: string | null;
  productSku: string | null;
  productImage: string | null;
  productBlocked: boolean;
  shopId: number;
  shopName: string | null;
  reason: ReportReason;
  detail: string | null;
  reporter: string | null;
  email: string | null;
  status: ReportStatus;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export const REPORT_STATUS_TONE: Record<ReportStatus, string> = {
  open: 'badge-warning',
  dismissed: 'badge-neutral',
  actioned: 'badge-danger',
};

export const DISPUTE_REASONS = ['not_received', 'wrong_item', 'damaged', 'not_as_described', 'missing_items', 'other'] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];
export type DisputeStatus = 'open' | 'escalated' | 'resolved' | 'cancelled';
export type DisputeSide = 'customer' | 'shop' | 'platform';

export interface DisputeSummary {
  disputeId: number;
  orderId: number;
  orderNo: string | null;
  orderTotal: number | null;
  shopId: number;
  shopName: string | null;
  customerName: string | null;
  reason: DisputeReason;
  status: DisputeStatus;
  resolution: string | null;
  escalatedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
  lastMessage: { side: DisputeSide; body: string; createdAt: string } | null;
}

export interface DisputeMessage {
  messageId: number;
  side: DisputeSide;
  body: string;
  hasImage: boolean;
  createdAt: string;
}

export interface DisputeThread {
  dispute: DisputeSummary;
  side: DisputeSide;
  customerPhone: string | null;
  messages: DisputeMessage[];
  can: { message: boolean; escalate: boolean; cancel: boolean; resolve: boolean };
}

export const DISPUTE_STATUS_TONE: Record<DisputeStatus, string> = {
  open: 'badge-warning',
  escalated: 'badge-danger',
  resolved: 'badge-success',
  cancelled: 'badge-neutral',
};

/** A complaint can be opened on a paid bill (or one whose slip was sent), not on a cancelled one. */
export const mayOpenDispute = (order: { status: string; hasSlip?: boolean }) =>
  ['paid', 'confirmed', 'packed', 'shipped', 'pack_failed'].includes(order.status) || (order.status === 'pending_payment' && !!order.hasSlip);
