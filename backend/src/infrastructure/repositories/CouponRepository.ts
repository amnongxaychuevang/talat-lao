import prisma, { Tx } from '../database/PrismaClient';
import type { ICouponRepository } from '../../domain/interfaces/ICouponRepository';

export interface CouponInput {
  code?: string;
  type?: 'percent' | 'amount';
  value?: number;
  maxDiscount?: number | null;
  minSubtotal?: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  maxUses?: number | null;
  isActive?: boolean;
  note?: string | null;
}

// Prisma Decimals as numbers for the browser.
export const toCouponView = (c: any) => ({
  couponId: c.couponId,
  code: c.code,
  type: c.type,
  value: Number(c.value),
  maxDiscount: c.maxDiscount == null ? null : Number(c.maxDiscount),
  minSubtotal: Number(c.minSubtotal),
  startsAt: c.startsAt,
  endsAt: c.endsAt,
  maxUses: c.maxUses,
  usedCount: c.usedCount,
  isActive: c.isActive,
  note: c.note,
  createdAt: c.createdAt,
});

class CouponRepository implements ICouponRepository {
  findByCode(code: string, db: Tx = prisma) {
    return db.coupon.findUnique({ where: { code } });
  }

  async claimUse(couponId: number, db: Tx) {
    // Only if a use is still left: two buyers cannot take the last one together.
    const updated = await db.$executeRaw`
      UPDATE coupons SET used_count = used_count + 1
      WHERE coupon_id = ${couponId} AND (max_uses IS NULL OR used_count < max_uses)`;
    return updated === 1;
  }

  list() {
    return prisma.coupon.findMany({ orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }] });
  }

  findById(couponId: number) {
    return prisma.coupon.findUnique({ where: { couponId } });
  }

  create(data: CouponInput) {
    return prisma.coupon.create({ data: data as any });
  }

  update(couponId: number, data: CouponInput) {
    return prisma.coupon.update({ where: { couponId }, data: data as any });
  }
}

export default new CouponRepository();
