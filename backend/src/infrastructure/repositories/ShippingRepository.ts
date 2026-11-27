import prisma, { Tx } from '../database/PrismaClient';
import type { IShippingRepository } from '../../domain/interfaces/IShippingRepository';
import { DEFAULT_SHIPPING_RATES, isCourier } from '../../domain/shipping';
import { notFound } from '../../domain/errors';

const toView = (r: any) => ({
  courier: r.courier,
  label: r.label,
  baseFee: Number(r.baseFee),
  extraPerItem: Number(r.extraPerItem),
  originBranch: r.originBranch ?? null,
  codEnabled: !!r.codEnabled,
  codFee: Number(r.codFee ?? 0),
  trackingUrl: r.trackingUrl ?? null,
  isActive: r.isActive,
  sortOrder: r.sortOrder,
});

class ShippingRepository implements IShippingRepository {
  async ensureDefaults() {
    for (const rate of DEFAULT_SHIPPING_RATES) {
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

  // An unknown code (e.g. an old J&T link) is simply not a courier we have.
  async find(courier: string, db: Tx = prisma) {
    if (!isCourier(courier)) return null;
    const rate = await db.shippingRate.findUnique({ where: { courier: courier as any } });
    return rate ? toView(rate) : null;
  }

  async update(courier: string, data: Partial<{ label: string; baseFee: number; extraPerItem: number; originBranch: string | null; codEnabled: boolean; codFee: number; trackingUrl: string | null; isActive: boolean; sortOrder: number }>) {
    if (!isCourier(courier)) throw notFound('Courier not found');
    return toView(await prisma.shippingRate.update({ where: { courier: courier as any }, data }));
  }
}

export default new ShippingRepository();
