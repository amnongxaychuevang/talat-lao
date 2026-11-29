import prisma, { Tx } from '../database/PrismaClient';
import type { PriceTier } from '../../domain/pricing';
import type { IPricingRepository, TierMap } from '../../domain/interfaces/IPricingRepository';

export type { TierMap };

class PricingRepository implements IPricingRepository {
  // productId → steps (ascending) for one customer. Guests and staff have none.
  async tierMap(customerId: number | null | undefined, productIds?: number[], db: Tx = prisma): Promise<TierMap> {
    const map: TierMap = new Map();
    if (!customerId) return map;
    const rows = await db.customerPrice.findMany({
      where: { customerId, ...(productIds ? { productId: { in: productIds } } : {}) },
      orderBy: { minQty: 'asc' },
    });
    for (const row of rows) {
      const list = map.get(row.productId) || [];
      list.push({ minQty: row.minQty, price: Number(row.price) });
      map.set(row.productId, list);
    }
    return map;
  }

  async discountPercent(customerId: number | null | undefined, db: Tx = prisma): Promise<number | null> {
    if (!customerId) return null;
    const user = await db.user.findUnique({ where: { userId: customerId }, select: { discountPercent: true, role: true } });
    const percent = user?.role === 'customer' && user.discountPercent != null ? Number(user.discountPercent) : null;
    return percent || null;
  }

  // Every product with this customer's steps (empty = pays the shop front price).
  async listForCustomer(customerId: number, { search = '', categoryId, shopId }: { search?: string; categoryId?: number; shopId?: number } = {}) {
    const where: any = {};
    // A shop sees and prices only its own products (undefined = platform admin, every shop).
    if (shopId) where.shopId = shopId;
    if (categoryId) where.categoryId = categoryId;
    if (search) where.OR = [{ name: { contains: search } }, { sku: { contains: search } }];

    const [products, tiers] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { name: 'asc' }, include: { category: { select: { name: true } } } }),
      this.tierMap(customerId),
    ]);
    return products.map((p) => ({
      productId: p.productId,
      sku: p.sku,
      name: p.name,
      category: p.category?.name ?? null,
      isActive: p.isActive,
      standardPrice: Number(p.standardPrice),
      tiers: tiers.get(p.productId) || [],
    }));
  }

  // Replaces all steps of one product for one customer; an empty list removes the special price.
  async replaceTiers(customerId: number, productId: number, tiers: PriceTier[]) {
    await prisma.$transaction([
      prisma.customerPrice.deleteMany({ where: { customerId, productId } }),
      prisma.customerPrice.createMany({
        data: tiers.map((t) => ({ customerId, productId, minQty: t.minQty, price: t.price })),
      }),
    ]);
    return (await this.tierMap(customerId, [productId])).get(productId) || [];
  }
}

export default new PricingRepository();
