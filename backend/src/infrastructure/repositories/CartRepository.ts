import prisma from '../database/PrismaClient';

export type CartLine = { productId: number; qty: number };

class CartRepository {
  find(userId: number) {
    return prisma.cartSnapshot.findUnique({ where: { userId } });
  }

  /** Saves the cart (a change makes it eligible for one new reminder); an empty cart removes the row. */
  async save(userId: number, items: CartLine[], lang: string) {
    if (!items.length) {
      await prisma.cartSnapshot.deleteMany({ where: { userId } });
      return;
    }
    await prisma.cartSnapshot.upsert({
      where: { userId },
      update: { items, lang, updatedAt: new Date() },
      create: { userId, items, lang },
    });
  }

  clear(userId: number) {
    return prisma.cartSnapshot.deleteMany({ where: { userId } });
  }

  /** Carts changed in this window, with the customer (the job picks those due). */
  recent(since: Date) {
    return prisma.cartSnapshot.findMany({ where: { updatedAt: { gte: since } }, include: { user: { select: { email: true, isActive: true } } } });
  }

  markReminded(userId: number) {
    return prisma.cartSnapshot.update({ where: { userId }, data: { remindedAt: new Date() } });
  }
}

export default new CartRepository();
