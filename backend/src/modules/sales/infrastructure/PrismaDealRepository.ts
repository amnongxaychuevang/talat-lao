import prisma from '../../../infrastructure/database/PrismaClient';
import type { Tx } from '../../../domain/interfaces/Transaction';
import { dealRunning, type DealRule } from '../../../domain/deals';

const db = (tx?: Tx): any => (tx as any) ?? prisma;

const include = {
  products: { include: { product: { select: { productId: true, sku: true, name: true, nameEn: true, color: true, size: true, imageUrl: true, standardPrice: true } } } },
} as const;

export interface DealInput {
  name: string;
  nameEn?: string | null;
  buyQty: number;
  freeQty: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  isActive?: boolean;
  productIds: number[];
}

const toRule = (d: any): DealRule => ({
  dealId: d.dealId, name: d.name, buyQty: d.buyQty, freeQty: d.freeQty, startsAt: d.startsAt, endsAt: d.endsAt, isActive: d.isActive,
  productIds: d.products.map((p: any) => p.productId),
});

export class PrismaDealRepository {
  list(shopId?: number) {
    return prisma.bundleDeal.findMany({ where: shopId ? { shopId } : {}, include, orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }] });
  }

  find(dealId: number) {
    return prisma.bundleDeal.findUnique({ where: { dealId }, include });
  }

  /** How many of these products belong to the shop (a deal lists only its own shop's goods). */
  countOwnProducts(shopId: number, productIds: number[]) {
    return prisma.product.count({ where: { shopId, productId: { in: [...new Set(productIds)] } } });
  }

  /** Products already in another running deal (a product is in one running deal at most). */
  async productsInOtherRunningDeals(productIds: number[], exceptDealId?: number) {
    const rows = await prisma.bundleDealProduct.findMany({
      where: { productId: { in: productIds }, ...(exceptDealId ? { dealId: { not: exceptDealId } } : {}) },
      include: { deal: true, product: { select: { sku: true } } },
    });
    return rows.filter((r) => dealRunning(r.deal) || (r.deal.isActive && r.deal.startsAt && r.deal.startsAt > new Date())).map((r) => r.product.sku);
  }

  create(shopId: number, input: DealInput) {
    const { productIds, ...data } = input;
    return prisma.bundleDeal.create({
      data: { ...data, shopId, products: { create: [...new Set(productIds)].map((productId) => ({ productId })) } },
      include,
    });
  }

  update(dealId: number, input: Partial<DealInput>) {
    const { productIds, ...data } = input;
    return prisma.bundleDeal.update({
      where: { dealId },
      data: { ...data, ...(productIds ? { products: { deleteMany: {}, create: [...new Set(productIds)].map((productId) => ({ productId })) } } : {}) },
      include,
    });
  }

  /** The deals of these shops as pricing rules (checkout prices each shop's bill with them). */
  async rulesForShops(shopIds: number[], tx?: Tx): Promise<Map<number, DealRule[]>> {
    const rows = await db(tx).bundleDeal.findMany({ where: { shopId: { in: shopIds }, isActive: true }, include: { products: { select: { productId: true } } } });
    const out = new Map<number, DealRule[]>();
    for (const d of rows) out.set(d.shopId, [...(out.get(d.shopId) ?? []), toRule(d)]);
    return out;
  }

  /** Running deal per product, for the "buy 2 get 1" badge on cards and the product page. */
  async runningByProduct(productIds: number[]) {
    if (!productIds.length) return new Map<number, { dealId: number; name: string; nameEn: string | null; buyQty: number; freeQty: number; endsAt: Date | null }>();
    const rows = await prisma.bundleDealProduct.findMany({ where: { productId: { in: productIds }, deal: { isActive: true } }, include: { deal: true } });
    const out = new Map<number, { dealId: number; name: string; nameEn: string | null; buyQty: number; freeQty: number; endsAt: Date | null }>();
    for (const r of rows) {
      if (!dealRunning(r.deal)) continue;
      out.set(r.productId, { dealId: r.deal.dealId, name: r.deal.name, nameEn: r.deal.nameEn, buyQty: r.deal.buyQty, freeQty: r.deal.freeQty, endsAt: r.deal.endsAt });
    }
    return out;
  }
}

export default new PrismaDealRepository();
