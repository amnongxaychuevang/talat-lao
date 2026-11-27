import prisma, { Tx } from '../database/PrismaClient';
import type { ILoyaltyRepository } from '../../domain/interfaces/ILoyaltyRepository';
import type { LoyaltyReason, LoyaltyRules } from '../../domain/loyalty';

const DEFAULTS: LoyaltyRules = { enabled: false, kipPerPoint: 10000, pointValue: 100, maxRedeemPercent: 50 };

class LoyaltyRepository implements ILoyaltyRepository {
  async rules(db: Tx = prisma): Promise<LoyaltyRules> {
    const row = await db.loyaltySetting.findUnique({ where: { id: 1 } });
    return row ? { enabled: row.enabled, kipPerPoint: row.kipPerPoint, pointValue: Number(row.pointValue), maxRedeemPercent: row.maxRedeemPercent } : DEFAULTS;
  }

  saveRules(data: Partial<LoyaltyRules>) {
    return prisma.loyaltySetting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  }

  async balance(userId: number, db: Tx = prisma) {
    const sum = await db.loyaltyEntry.aggregate({ where: { userId }, _sum: { points: true } });
    return sum._sum.points ?? 0;
  }

  add(entry: { userId: number; orderId?: number | null; points: number; reason: LoyaltyReason; note?: string | null; createdBy?: number | null }, db: Tx = prisma) {
    return db.loyaltyEntry.create({ data: { ...entry, orderId: entry.orderId ?? null, note: entry.note ?? null, createdBy: entry.createdBy ?? null } });
  }

  forOrder(orderId: number) {
    return prisma.loyaltyEntry.findMany({ where: { orderId }, select: { reason: true, points: true } });
  }

  async history(userId: number, { page = 1, limit = 20 } = {}) {
    const [entries, total] = await Promise.all([
      prisma.loyaltyEntry.findMany({
        where: { userId }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        include: { order: { select: { orderNo: true } } },
      }),
      prisma.loyaltyEntry.count({ where: { userId } }),
    ]);
    return { entries, total, page, limit };
  }
}

export default new LoyaltyRepository();
