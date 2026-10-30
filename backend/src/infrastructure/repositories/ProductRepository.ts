import prisma from '../database/PrismaClient';
import { fail } from '../../domain/errors';
import { groupKey } from '../../domain/productGroups';

export interface ProductInput {
  sku?: string;
  name?: string;
  categoryId?: number | null;
  color?: string | null;
  size?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  standardPrice?: number;
  costPrice?: number;
  stockQty?: number;
  isActive?: boolean;
  promoPrice?: number | null;
  promoStartsAt?: Date | null;
  promoEndsAt?: Date | null;
}

const withCategory = { category: { select: { categoryId: true, name: true } } } as const;

class ProductRepository {
  async list({ search = '', categoryId, includeInactive = false, inStockOnly = false, lowStockAt, page = 1, limit = 50 }: {
    search?: string; categoryId?: number; includeInactive?: boolean; inStockOnly?: boolean; lowStockAt?: number; page?: number; limit?: number;
  } = {}) {
    const where: any = {};
    if (!includeInactive) where.isActive = true;
    if (categoryId) where.categoryId = categoryId;
    if (inStockOnly) where.stockQty = { gt: 0 };
    if (lowStockAt !== undefined) where.stockQty = { lte: lowStockAt };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { color: { contains: search } },
        { size: { contains: search } },
        { category: { name: { contains: search } } },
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
  async listFamilies({ search = '', categoryId }: { search?: string; categoryId?: number } = {}) {
    const base: any = { isActive: true, ...(categoryId ? { categoryId } : {}) };
    let where = base;
    if (search) {
      const matched = await prisma.product.findMany({
        where: {
          ...base,
          OR: [
            { name: { contains: search } },
            { sku: { contains: search } },
            { color: { contains: search } },
            { size: { contains: search } },
            { category: { name: { contains: search } } },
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
  async soldQtySince(since: Date, statuses: string[]) {
    const rows = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: { status: { in: statuses as any }, createdAt: { gte: since } } },
      _sum: { qty: true },
    });
    return new Map(rows.map((r) => [r.productId, r._sum.qty ?? 0]));
  }

  /** The product's family (same name in the same category, as on the shop card), each with its extra photos. */
  async findFamily(productId: number, { includeInactive = false } = {}) {
    const product = await prisma.product.findUnique({ where: { productId } });
    if (!product) return [];
    const candidates = await prisma.product.findMany({
      where: { categoryId: product.categoryId, ...(includeInactive ? {} : { isActive: true }) },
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

  // Admin: money tied up in stock = Σ cost × qty over every SKU.
  async stockSummary() {
    const rows = await prisma.$queryRaw<{ stockValue: any; pieces: any; skus: any; outOfStock: any }[]>`
      SELECT COALESCE(SUM(cost_price * stock_qty), 0) AS stockValue,
             COALESCE(SUM(stock_qty), 0) AS pieces,
             COUNT(*) AS skus,
             COALESCE(SUM(stock_qty <= 0), 0) AS outOfStock
      FROM products`;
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
