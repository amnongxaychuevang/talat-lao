import prisma from '../../../infrastructure/database/PrismaClient';
import { DEFAULT_TRIAL_DAYS } from '../../../domain/shopPlans';
import type { Tx } from '../../../domain/interfaces/Transaction';
import type { BillingSettingsInput, IBillingRepository, NewSubscription, PlanInput } from '../domain/IBillingRepository';

const SETTINGS_ID = 1;
const db = (tx?: Tx): any => (tx as any) ?? prisma;

const subscriptionInclude = {
  shop: { select: { shopId: true, name: true, slug: true, planEndsAt: true } },
  plan: { select: { planId: true, name: true, nameEn: true } },
} as const;

export class PrismaBillingRepository implements IBillingRepository {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => fn(tx));
  }

  async settings(tx?: Tx) {
    const row = await db(tx).platformBilling.findUnique({ where: { id: SETTINGS_ID } });
    return row ?? { id: SETTINGS_ID, bankName: null, accountName: null, accountNo: null, qrImageUrl: null, instructions: null, trialDays: DEFAULT_TRIAL_DAYS, updatedAt: null };
  }

  saveSettings(data: BillingSettingsInput) {
    return prisma.platformBilling.upsert({ where: { id: SETTINGS_ID }, update: data, create: { id: SETTINGS_ID, ...data } });
  }

  listPlans(includeInactive: boolean) {
    return prisma.shopPlan.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { months: 'asc' }],
    });
  }

  findPlan(planId: number) {
    return prisma.shopPlan.findUnique({ where: { planId } });
  }

  createPlan(data: PlanInput) {
    return prisma.shopPlan.create({ data });
  }

  updatePlan(planId: number, data: Partial<PlanInput>) {
    return prisma.shopPlan.update({ where: { planId }, data });
  }

  async shop(shopId: number, tx?: Tx) {
    return db(tx).shop.findFirst({
      where: { shopId, deletedAt: null },
      select: { shopId: true, name: true, isActive: true, planEndsAt: true },
    });
  }

  async setShopPlanEnd(shopId: number, planEndsAt: Date, tx?: Tx) {
    await db(tx).shop.update({ where: { shopId }, data: { planEndsAt } });
  }

  async listSubscriptions({ shopId, status, page, limit }: { shopId?: number; status?: string; page: number; limit: number }) {
    const where: any = {};
    if (shopId) where.shopId = shopId;
    if (status) where.status = status;
    const [subscriptions, total] = await Promise.all([
      prisma.shopSubscription.findMany({ where, include: subscriptionInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.shopSubscription.count({ where }),
    ]);
    return { subscriptions, total, page, limit };
  }

  findSubscription(subscriptionId: number, tx?: Tx) {
    return db(tx).shopSubscription.findUnique({ where: { subscriptionId }, include: subscriptionInclude });
  }

  async hasPending(shopId: number) {
    return (await prisma.shopSubscription.count({ where: { shopId, status: 'pending' } })) > 0;
  }

  async slipHashUsed(slipHash: string) {
    return (await prisma.shopSubscription.count({ where: { slipHash } })) > 0;
  }

  createSubscription(data: NewSubscription, tx?: Tx) {
    return db(tx).shopSubscription.create({ data, include: subscriptionInclude });
  }

  async claimPending(subscriptionId: number, decision: 'approved' | 'rejected', adminId: number, extra: { rejectReason?: string | null }, tx?: Tx) {
    const res = await db(tx).shopSubscription.updateMany({
      where: { subscriptionId, status: 'pending' },
      data: { status: decision, reviewedBy: adminId, reviewedAt: new Date(), rejectReason: extra.rejectReason ?? null },
    });
    return res.count === 1;
  }

  async setPeriod(subscriptionId: number, periodStart: Date, periodEnd: Date, tx?: Tx) {
    await db(tx).shopSubscription.update({ where: { subscriptionId }, data: { periodStart, periodEnd } });
  }

  pendingCount() {
    return prisma.shopSubscription.count({ where: { status: 'pending' } });
  }

  async approvedTotalSince(since: Date) {
    const r = await prisma.shopSubscription.aggregate({ _sum: { amount: true }, where: { status: 'approved', reviewedAt: { gte: since } } });
    return Number(r._sum.amount ?? 0);
  }
}

export default new PrismaBillingRepository();
