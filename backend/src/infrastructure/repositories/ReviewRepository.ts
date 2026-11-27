import prisma from '../database/PrismaClient';

class ReviewRepository {
  /** Visible reviews of these products (a family), newest first. */
  listForProducts(productIds: number[], take = 50) {
    return prisma.productReview.findMany({
      where: { productId: { in: productIds }, isHidden: false },
      orderBy: { createdAt: 'desc' },
      take,
      include: { user: { select: { fullName: true, username: true } }, product: { select: { color: true, colorEn: true, size: true } } },
    });
  }

  /** Every visible rating per product (for card stars and the average). */
  async ratingsByProduct(productIds?: number[]) {
    const rows = await prisma.productReview.findMany({
      where: { isHidden: false, ...(productIds ? { productId: { in: productIds } } : {}) },
      select: { productId: true, rating: true },
    });
    const map = new Map<number, number[]>();
    for (const r of rows) map.set(r.productId, [...(map.get(r.productId) ?? []), r.rating]);
    return map;
  }

  /** Writes or rewrites the review of one bill line. */
  save(data: { itemId: number; productId: number; userId: number; rating: number; comment: string | null }) {
    return prisma.productReview.upsert({
      where: { itemId: data.itemId },
      update: { rating: data.rating, comment: data.comment },
      create: data,
    });
  }

  findItemWithOrder(itemId: number) {
    return prisma.orderItem.findUnique({ where: { itemId }, include: { order: { select: { orderId: true, status: true, customerId: true } } } });
  }

  /** Admin moderation list, newest first. */
  async list({ hidden, shopId, page = 1, limit = 20 }: { hidden?: boolean; shopId?: number; page?: number; limit?: number }) {
    const where: any = {
      ...(hidden === undefined ? {} : { isHidden: hidden }),
      ...(shopId ? { product: { shopId } } : {}),
    };
    const [reviews, total] = await Promise.all([
      prisma.productReview.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        include: { user: { select: { userId: true, username: true, fullName: true } }, product: { select: { productId: true, sku: true, name: true } }, item: { select: { orderId: true } } },
      }),
      prisma.productReview.count({ where }),
    ]);
    return { reviews, total, page, limit };
  }

  findById(reviewId: number) {
    return prisma.productReview.findUnique({ where: { reviewId }, include: { product: { select: { shopId: true } } } });
  }

  setHidden(reviewId: number, isHidden: boolean) {
    return prisma.productReview.update({ where: { reviewId }, data: { isHidden } });
  }
}

export default new ReviewRepository();
