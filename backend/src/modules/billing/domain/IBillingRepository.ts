import type { ITransactional, Tx } from '../../../domain/interfaces/Transaction';

export interface PlanInput {
  name: string;
  nameEn?: string | null;
  months: number;
  price: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface BillingSettingsInput {
  bankName?: string | null;
  accountName?: string | null;
  accountNo?: string | null;
  qrImageUrl?: string | null;
  instructions?: string | null;
  trialDays?: number;
}

export interface ShopPlanFacts {
  shopId: number;
  name: string;
  isActive: boolean;
  planEndsAt: Date | null;
}

export interface NewSubscription {
  shopId: number;
  planId: number | null;
  kind: 'paid' | 'grant';
  status: 'pending' | 'approved';
  months: number;
  amount: number;
  slipUrl?: string | null;
  slipHash?: string | null;
  note?: string | null;
  periodStart?: Date | null;
  periodEnd?: Date | null;
  requestedBy: number;
  reviewedBy?: number | null;
  reviewedAt?: Date | null;
}

export interface IBillingRepository extends ITransactional {
  settings(tx?: Tx): Promise<any>;
  saveSettings(data: BillingSettingsInput): Promise<any>;

  listPlans(includeInactive: boolean): Promise<any[]>;
  findPlan(planId: number): Promise<any | null>;
  createPlan(data: PlanInput): Promise<any>;
  updatePlan(planId: number, data: Partial<PlanInput>): Promise<any>;

  shop(shopId: number, tx?: Tx): Promise<ShopPlanFacts | null>;
  setShopPlanEnd(shopId: number, planEndsAt: Date, tx?: Tx): Promise<void>;

  listSubscriptions(q: { shopId?: number; status?: string; page: number; limit: number }): Promise<{ subscriptions: any[]; total: number; page: number; limit: number }>;
  findSubscription(subscriptionId: number, tx?: Tx): Promise<any | null>;
  hasPending(shopId: number): Promise<boolean>;
  slipHashUsed(slipHash: string): Promise<boolean>;
  createSubscription(data: NewSubscription, tx?: Tx): Promise<any>;
  /** Marks a pending request decided; false when it was not pending any more (someone else decided). */
  claimPending(subscriptionId: number, decision: 'approved' | 'rejected', adminId: number, extra: { rejectReason?: string | null }, tx?: Tx): Promise<boolean>;
  setPeriod(subscriptionId: number, periodStart: Date, periodEnd: Date, tx?: Tx): Promise<void>;
  pendingCount(): Promise<number>;
  /** Money from approved packages since a moment (platform income). */
  approvedTotalSince(since: Date): Promise<number>;
}
