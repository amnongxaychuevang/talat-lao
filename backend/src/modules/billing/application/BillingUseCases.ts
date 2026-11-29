import { fail, notFound } from '../../../domain/errors';
import { addDays, extendPlan, extendPlanByDays, assertValidPlan } from '../../../domain/shopPlans';
import type { IBillingRepository, PlanInput } from '../domain/IBillingRepository';

export interface SlipStore {
  saveSlip(buffer: Buffer, mimetype: string): Promise<string>;
  removeSlip(name?: string | null): Promise<void>;
  sha256(buffer: Buffer): string;
}

/**
 * Shop packages. Shops pay the platform by bank transfer and send the slip; the platform admin
 * checks it and approves (no payment gateway). Approving moves the shop's end date forward.
 */
export class BillingUseCases {
  constructor(private readonly billing: IBillingRepository, private readonly slips: SlipStore) {}

  // ─── Packages (platform admin) ─────────────────────────
  createPlan(input: PlanInput) {
    assertValidPlan(input);
    return this.billing.createPlan({ ...input, name: input.name.trim(), nameEn: input.nameEn?.trim() || null });
  }

  async updatePlan(planId: number, input: Partial<PlanInput>) {
    const before = await this.billing.findPlan(planId);
    if (!before) throw notFound('Package not found');
    assertValidPlan({ months: input.months ?? before.months, price: input.price ?? Number(before.price) });
    return this.billing.updatePlan(planId, input);
  }

  // ─── A shop buys a package ────────────────────────────
  /** The shop owner sends the slip for one package; it waits for the platform admin. */
  async submitPayment(shopId: number, planId: number, slip: { buffer: Buffer; mimetype: string }, userId: number, note?: string | null) {
    const plan = await this.billing.findPlan(planId);
    if (!plan || !plan.isActive) throw notFound('Package not found');
    if (!(await this.billing.shop(shopId))) throw notFound('Shop not found');
    // One request at a time keeps the platform admin's list clear and stops paying twice by mistake.
    if (await this.billing.hasPending(shopId)) throw fail('A payment for this shop is already waiting for approval', 409);
    const slipHash = this.slips.sha256(slip.buffer);
    if (await this.billing.slipHashUsed(slipHash)) throw fail('This slip has already been used', 409);

    const slipUrl = await this.slips.saveSlip(slip.buffer, slip.mimetype);
    try {
      return await this.billing.createSubscription({
        shopId, planId, kind: 'paid', status: 'pending', months: plan.months, amount: Number(plan.price),
        slipUrl, slipHash, note: note?.trim() || null, requestedBy: userId,
      });
    } catch (error) {
      await this.slips.removeSlip(slipUrl);
      throw error;
    }
  }

  // ─── The platform admin decides ───────────────────────
  /** Approves a paid request: the paid months start when the current time runs out (or now). */
  approve(subscriptionId: number, adminId: number) {
    return this.billing.transaction(async (tx) => {
      const sub = await this.billing.findSubscription(subscriptionId, tx);
      if (!sub) throw notFound('Payment not found');
      if (!(await this.billing.claimPending(subscriptionId, 'approved', adminId, {}, tx))) {
        throw fail('This payment was already decided', 409);
      }
      const shop = await this.billing.shop(sub.shopId, tx);
      if (!shop) throw notFound('Shop not found');
      const { periodStart, periodEnd } = extendPlan(shop.planEndsAt, sub.months);
      await this.billing.setPeriod(subscriptionId, periodStart, periodEnd, tx);
      await this.billing.setShopPlanEnd(sub.shopId, periodEnd, tx);
      return this.billing.findSubscription(subscriptionId, tx);
    });
  }

  async reject(subscriptionId: number, adminId: number, reason: string) {
    const sub = await this.billing.findSubscription(subscriptionId);
    if (!sub) throw notFound('Payment not found');
    if (!reason?.trim()) throw fail('Please give a reason');
    if (!(await this.billing.claimPending(subscriptionId, 'rejected', adminId, { rejectReason: reason.trim() }))) {
      throw fail('This payment was already decided', 409);
    }
    return this.billing.findSubscription(subscriptionId);
  }

  /** Free time by hand (friends testing, compensation): recorded like a package, at no charge. */
  grant(shopId: number, input: { months?: number; days?: number; note?: string | null }, adminId: number) {
    if (!input.months === !input.days) throw fail('Give either months or days');
    return this.billing.transaction(async (tx) => {
      const shop = await this.billing.shop(shopId, tx);
      if (!shop) throw notFound('Shop not found');
      const { periodStart, periodEnd } = input.months
        ? extendPlan(shop.planEndsAt, input.months)
        : extendPlanByDays(shop.planEndsAt, input.days!);
      const now = new Date();
      const sub = await this.billing.createSubscription({
        shopId, planId: null, kind: 'grant', status: 'approved', months: input.months ?? 0, amount: 0,
        note: input.note?.trim() || (input.days ? `+${input.days} days` : null),
        periodStart, periodEnd, requestedBy: adminId, reviewedBy: adminId, reviewedAt: now,
      }, tx);
      await this.billing.setShopPlanEnd(shopId, periodEnd, tx);
      return sub;
    });
  }

  /**
   * When the platform admin opens (approves) a shop for the first time it gets the free trial.
   * A shop that already had time keeps it (re-opening a suspended shop gives no new trial).
   */
  async startTrialIfNew(shopId: number) {
    const shop = await this.billing.shop(shopId);
    if (!shop || shop.planEndsAt) return null;
    const { trialDays } = await this.billing.settings();
    const end = addDays(new Date(), Math.max(0, Number(trialDays) || 0));
    await this.billing.setShopPlanEnd(shopId, end);
    return end;
  }
}
