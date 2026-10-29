import prisma, { Tx } from '../database/PrismaClient';
import type { IShippingRepository } from '../../domain/interfaces/IShippingRepository';

// Starting values only; admin changes them in the back office.
const DEFAULT_RATES = [
  { courier: 'jt', label: 'J&T Express', baseFee: 35, extraPerItem: 0, sortOrder: 1 },
  { courier: 'flash', label: 'Flash Express', baseFee: 40, extraPerItem: 0, sortOrder: 2 },
  { courier: 'kerry', label: 'Kerry Express', baseFee: 50, extraPerItem: 0, sortOrder: 3 },
  { courier: 'pickup', label: 'Pick up at shop', baseFee: 0, extraPerItem: 0, sortOrder: 4 },
] as const;

const toView = (r: any) => ({
  courier: r.courier,
  label: r.label,
  baseFee: Number(r.baseFee),
  extraPerItem: Number(r.extraPerItem),
  isActive: r.isActive,
  sortOrder: r.sortOrder,
});

class ShippingRepository implements IShippingRepository {
  async ensureDefaults() {
    for (const rate of DEFAULT_RATES) {
      await prisma.shippingRate.upsert({ where: { courier: rate.courier }, update: {}, create: rate as any });
    }
  }

  async list(includeInactive = false) {
    const rates = await prisma.shippingRate.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rates.map(toView);
  }

  async find(courier: string, db: Tx = prisma) {
    const rate = await db.shippingRate.findUnique({ where: { courier: courier as any } });
    return rate ? toView(rate) : null;
  }

  async update(courier: string, data: Partial<{ label: string; baseFee: number; extraPerItem: number; isActive: boolean; sortOrder: number }>) {
    return toView(await prisma.shippingRate.update({ where: { courier: courier as any }, data }));
  }
}

export default new ShippingRepository();
