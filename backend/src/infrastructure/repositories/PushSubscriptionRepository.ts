import prisma from '../database/PrismaClient';

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: number | null;
  orderId?: number | null;
  lang: string;
}

// Phones and browsers that asked for order notifications.
class PushSubscriptionRepository {
  /** One row per device. Subscribing again adds the account or bill to it instead of dropping the old one. */
  save({ endpoint, p256dh, auth, userId, orderId, lang }: PushSubscriptionInput) {
    return prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh, auth, userId: userId ?? null, orderId: orderId ?? null, lang },
      update: { p256dh, auth, lang, ...(userId ? { userId } : {}), ...(orderId ? { orderId } : {}) },
    });
  }

  remove(endpoint: string) {
    return prisma.pushSubscription.deleteMany({ where: { endpoint } });
  }

  removeIds(ids: number[]) {
    return prisma.pushSubscription.deleteMany({ where: { id: { in: ids } } });
  }

  /** A signed-in customer's devices. */
  forUser(userId: number) {
    return prisma.pushSubscription.findMany({ where: { userId } });
  }

  /** Devices of the bill's customer, or of a guest who follows this one bill. */
  forOrder(order: { orderId: number; customerId: number | null }) {
    return prisma.pushSubscription.findMany({
      where: { OR: [{ orderId: order.orderId }, ...(order.customerId ? [{ userId: order.customerId }] : [])] },
    });
  }
}

export default new PushSubscriptionRepository();
