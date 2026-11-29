// Shop packages (how the marketplace earns): a shop pays the platform for 1, 3, 6, 12 months…
// by bank transfer + slip; the platform admin approves. Same rules as backend/src/domain/shopPlans.ts.

export type PlanState = 'active' | 'expiring' | 'expired' | 'none';
export type SubscriptionStatus = 'pending' | 'approved' | 'rejected';
export type SubscriptionKind = 'paid' | 'grant';

export interface ShopPlan {
  planId: number;
  name: string;
  nameEn: string | null;
  months: number;
  price: number;
  isActive: boolean;
  sortOrder: number;
}

export interface ShopPlanInput {
  name: string;
  nameEn?: string | null;
  months: number;
  price: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface BillingSettings {
  bankName: string | null;
  accountName: string | null;
  accountNo: string | null;
  qrImageUrl: string | null;
  instructions: string | null;
  /** 0 = no free trial: a new shop must buy a package before it opens. */
  trialDays: number;
}

/** A shop's trial or paid time as its owner sees it. */
export interface ShopPlanStatus {
  shopId: number;
  name: string;
  planEndsAt: string | null;
  state: PlanState;
  daysLeft: number;
}

export interface ShopSubscription {
  subscriptionId: number;
  shopId: number;
  shopName: string | null;
  planId: number | null;
  planName: string | null;
  planNameEn: string | null;
  kind: SubscriptionKind;
  status: SubscriptionStatus;
  months: number;
  amount: number;
  hasSlip: boolean;
  note: string | null;
  rejectReason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface SubscriptionPage {
  subscriptions: ShopSubscription[];
  total: number;
  page: number;
  limit: number;
}

/** Days before the end when the owner is warned (backend PLAN_WARN_DAYS). */
export const PLAN_WARN_DAYS = 7;

/** The tone a plan state is shown in. */
export const PLAN_STATE_TONE: Record<PlanState, string> = {
  active: 'badge-success',
  expiring: 'badge-warning',
  expired: 'badge-danger',
  none: 'badge-neutral',
};

export const SUBSCRIPTION_STATUS_TONE: Record<SubscriptionStatus, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
};

export const hasBillingAccount = (s: BillingSettings | null | undefined) => !!(s && (s.accountNo || s.qrImageUrl));

/** Price per month, to compare packages. */
export const pricePerMonth = (p: Pick<ShopPlan, 'price' | 'months'>) => (p.months > 0 ? Math.round(p.price / p.months) : p.price);
