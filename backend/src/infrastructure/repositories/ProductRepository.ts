import { Prisma } from '@prisma/client';
import prisma from '../database/PrismaClient';
import { fail } from '../../domain/errors';
import { groupKey } from '../../domain/productGroups';

export interface ProductInput {
  shopId?: number;
  sku?: string;
  name?: string;
  brand?: string | null;
  categoryId?: number | null;
  color?: string | null;
  size?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  standardPrice?: number;
  costPrice?: number;
  stockQty?: number;
  isActive?: boolean;
  tracksExpiry?: boolean;
  mfgDate?: Date | null;
  expiryDate?: Date | null;
  promoPrice?: number | null;
  promoStartsAt?: Date | null;
  promoEndsAt?: Date | null;
}

const withCategory = {
  category: { select: { categoryId: true, name: true, nameEn: true } },
  shop: { select: { shopId: true, name: true, slug: true, logoUrl: true } },
} as const;

/**
 * Shops that sell on the shop front right now: approved, not deleted, inside their trial or package
 * (same rule as domain/shopPlans.shopTakesOrders, as a query).
 */
export const openShopWhere = (now: Date = new Date()) => ({ isActive: true, deletedAt: null, planEndsAt: { gt: now } });

class ProductRepository {
  async list({ search = '', categoryId, brand, shopId, includeInactive = false, inStockOnly = false, lowStockAt, openShopsOnly = false, page = 1, limit = 50 }: {
    search?: string; categoryId?: number; brand?: string; shopId?: number; includeInactive?: boolean; inStockOnly?: boolean; lowStockAt?: number;
    /** Shop front: only goods of shops that are open (back office lists its own shop whatever its plan). */
    openShopsOnly?: boolean; page?: number; limit?: number;
  } = {}) {
    const where: any = {};
    if (!includeInactive) where.isActive = true;
    if (openShopsOnly) where.shop = openShopWhere();
    if (shopId) where.shopId = shopId;
    if (categoryId) where.categoryId = categoryId;
    if (brand) where.brand = brand;
    if (inStockOnly) where.stockQty = { gt: 0 };
    if (lowStockAt !== undefined) where.stockQty = { lte: lowStockAt };
    if (search) {
      where.OR = [
        { name: { contains: search } },
            { nameEn: { contains: search } },
        { sku: { contains: search } },
        { barcode: search },
        { color: { contains: search } },
        { size: { contains: search } },
        { brand: { contains: search } },
        { category: { name: { contains: search } } },
            { category: { nameEn: { contains: search } } },
      ];
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        // The low stock list reads best emptiest first.
        orderBy: lowStockAt !== undefined ? [{ stockQty: 'asc' }, { name: 'asc' }] : [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
        include: withCategory,
      }),
      prisma.product.count({ where }),
    ]);
    return { products, total, page, limit };
  }

  /**
   * Shop front: every product on sale whose family (same name and category)
   * has at least one product matching the search, so a search for "XL"
   * still brings the whole t-shirt with all its colours and sizes.
   */
  async listFamilies({ search = '', categoryId, brand, shopId }: { search?: string; categoryId?: number; brand?: string; shopId?: number } = {}) {
    // The shop front: only open shops' goods.
    const base: any = { isActive: true, shop: openShopWhere(), ...(shopId ? { shopId } : {}), ...(categoryId ? { categoryId } : {}), ...(brand ? { brand } : {}) };
    let where = base;
    if (search) {
      const matched = await prisma.product.findMany({
        where: {
          ...base,
          OR: [
            { name: { contains: search } },
            { nameEn: { contains: search } },
            { sku: { contains: search } },
            { barcode: search },
        { barcode: search },
            { color: { contains: search } },
            { size: { contains: search } },
            { brand: { contains: search } },
            { category: { name: { contains: search } } },
            { category: { nameEn: { contains: search } } },
          ],
        },
        select: { name: true, categoryId: true },
        distinct: ['name', 'categoryId'],
      });
      if (!matched.length) return [];
      where = { ...base, OR: matched.map((m) => ({ name: m.name, categoryId: m.categoryId })) };
    }
    return prisma.product.findMany({
      where,
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }, { color: 'asc' }, { productId: 'asc' }],
      include: withCategory,
    });
  }

  /** Pieces sold per product on bills in the given statuses created since the date. */
  async soldQtySince(since: Date, statuses: string[], lineStatuses: readonly string[]) {
    const rows = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: { status: { in: lineStatuses as any }, order: { status: { in: statuses as any }, createdAt: { gte: since } } },
      _sum: { qty: true },
    });
    return new Map(rows.map((r) => [r.productId, r._sum.qty ?? 0]));
  }

  /**
   * "Bought together": products that were on the same paid bills as any of `productIds` (the family on
   * screen) since `since`, with how many bills each shared. The family itself is left out.
   */
  async boughtWith(productIds: number[], since: Date, statuses: string[]) {
    if (!productIds.length) return new Map<number, number>();
    const rows = await prisma.$queryRaw<{ productId: number; n: bigint }[]>`
      SELECT oi2.product_id AS productId, COUNT(DISTINCT oi2.order_id) AS n
      FROM order_items oi1
      JOIN orders o ON o.order_id = oi1.order_id
      JOIN order_items oi2 ON oi2.order_id = oi1.order_id
      WHERE oi1.product_id IN (${Prisma.join(productIds)})
        AND oi2.product_id NOT IN (${Prisma.join(productIds)})
        AND o.status IN (${Prisma.join(statuses)})
        AND o.created_at >= ${since}
      GROUP BY oi2.product_id
      ORDER BY n DESC
      LIMIT 60`;
    return new Map(rows.map((r) => [Number(r.productId), Number(r.n)]));
  }

  /** The product's family (same name in the same category, as on the shop card), each with its extra photos. */
  async findFamily(productId: number, { includeInactive = false } = {}) {
    const product = await prisma.product.findUnique({ where: { productId } });
    if (!product) return [];
    const candidates = await prisma.product.findMany({
      where: { categoryId: product.categoryId, shopId: product.shopId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ color: 'asc' }, { productId: 'asc' }],
      include: { ...withCategory, images: { orderBy: [{ sortOrder: 'asc' }, { imageId: 'asc' }] } },
    });
    const key = groupKey(product);
    return candidates.filter((p) => groupKey(p) === key);
  }

  countImages(productId: number) {
    return prisma.productImage.count({ where: { productId } });
  }

  addImage(productId: number, url: string, sortOrder: number) {
    return prisma.productImage.create({ data: { productId, url, sortOrder } });
  }

  findImage(imageId: number) {
    return prisma.productImage.findUnique({ where: { imageId } });
  }

  deleteImage(imageId: number) {
    return prisma.productImage.delete({ where: { imageId } });
  }

  imagesOf(productId: number) {
    return prisma.productImage.findMany({ where: { productId }, orderBy: [{ sortOrder: 'asc' }, { imageId: 'asc' }] });
  }

  findById(productId: number) {
    return prisma.product.findUnique({ where: { productId }, include: withCategory });
  }

  findBySku(sku: string) {
    return prisma.product.findUnique({ where: { sku } });
  }

  /** What a scanner read: the maker's barcode first, then the shop's SKU (exact, any case). */
  async findByCode(code: string) {
    const byBarcode = await prisma.product.findUnique({ where: { barcode: code }, include: withCategory });
    return byBarcode ?? prisma.product.findFirst({ where: { sku: code }, include: withCategory });
  }

  create(data: ProductInput) {
    return prisma.product.create({ data: data as any, include: withCategory });
  }

  update(productId: number, data: ProductInput) {
    return prisma.product.update({ where: { productId }, data: data as any, include: withCategory });
  }

  // Sold or imported products stay; hide them instead, or old bills lose their lines.
  async delete(productId: number) {
    const [sold, imported] = await Promise.all([
      prisma.orderItem.count({ where: { productId } }),
      prisma.stockImportItem.count({ where: { productId } }),
    ]);
    if (sold + imported > 0) {
      throw fail('This product is used in bills or stock imports. Hide it instead of deleting.', 409);
    }
    return prisma.product.delete({ where: { productId } });
  }

  /** Brands in use, A–Z: on sale only for the shop filter, all for the back office. Empty when the shop uses none. */
  async brands({ includeInactive = false, shopId, categoryId }: { includeInactive?: boolean; shopId?: number; categoryId?: number } = {}) {
    const rows = await prisma.product.findMany({
      where: {
        brand: { not: null },
        // Shoppers: only what they can buy (active products of open shops).
        ...(includeInactive ? {} : { isActive: true, shop: openShopWhere() }),
        ...(shopId ? { shopId } : {}),
        ...(categoryId ? { categoryId } : {}),
      },
      select: { brand: true },
      distinct: ['brand'],
      orderBy: { brand: 'asc' },
    });
    return rows.map((r) => r.brand!).filter(Boolean);
  }

  /** Whether any product tracks expiry dates (the expiry page and its menu entry show only then). */
  async anyTracksExpiry(shopId?: number) {
    return (await prisma.product.count({ where: { tracksExpiry: true, ...(shopId ? { shopId } : {}) } })) > 0;
  }

  /**
   * Products that track expiry and have stock, each with every expiry-dated line of its approved
   * receiving bills. domain/expiry.ts works out which of those pieces are still on the shelf.
   */
  expiryStock({ search = '', shopId }: { search?: string; shopId?: number } = {}) {
    return prisma.product.findMany({
      where: {
        tracksExpiry: true,
        stockQty: { gt: 0 },
        ...(shopId ? { shopId } : {}),
        ...(search ? { OR: [{ name: { contains: search } },
            { nameEn: { contains: search } }, { sku: { contains: search } }, { brand: { contains: search } }] } : {}),
      },
      select: {
        productId: true, sku: true, name: true, brand: true, color: true, size: true, stockQty: true, isActive: true,
        importItems: {
          where: { expiryDate: { not: null }, stockImport: { status: 'approved' } },
          select: { lotNo: true, expiryDate: true, qty: true },
        },
      },
      orderBy: [{ name: 'asc' }, { productId: 'asc' }],
    });
  }

  // Admin: money tied up in stock = Σ cost × qty over every SKU.
  async stockSummary(shopId?: number) {
    const shopSql = shopId ? Prisma.sql`WHERE shop_id = ${shopId}` : Prisma.empty;
    const rows = await prisma.$queryRaw<{ stockValue: any; pieces: any; skus: any; outOfStock: any }[]>`
      SELECT COALESCE(SUM(cost_price * stock_qty), 0) AS stockValue,
             COALESCE(SUM(stock_qty), 0) AS pieces,
             COUNT(*) AS skus,
             COALESCE(SUM(stock_qty <= 0), 0) AS outOfStock
      FROM products ${shopSql}`;
    const r = rows[0];
    return {
      stockValue: Number(r.stockValue),
      totalPieces: Number(r.pieces),
      skuCount: Number(r.skus),
      outOfStock: Number(r.outOfStock),
    };
  }
}

export default new ProductRepository();
