import prisma from '../database/PrismaClient';

class WishlistRepository {
  /** The product ids a customer saved, newest first. */
  async productIds(userId: number) {
    const rows = await prisma.wishlistItem.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { productId: true } });
    return rows.map((r) => r.productId);
  }

  add(userId: number, productId: number) {
    return prisma.wishlistItem.upsert({ where: { userId_productId: { userId, productId } }, update: {}, create: { userId, productId } });
  }

  /** Takes these products off (every colour/size of a card at once). */
  remove(userId: number, productIds: number[]) {
    return prisma.wishlistItem.deleteMany({ where: { userId, productId: { in: productIds } } });
  }
}

export default new WishlistRepository();
