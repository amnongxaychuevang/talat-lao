import prisma from '../database/PrismaClient';

class StockAlertRepository {
  /** One open alert per person and product (asking again just keeps it). */
  async add(data: { productId: number; userId?: number | null; email?: string | null; lang: string }) {
    const who = data.userId ? { userId: data.userId } : { email: data.email };
    const open = await prisma.stockAlert.findFirst({ where: { productId: data.productId, notifiedAt: null, ...who } });
    if (open) return prisma.stockAlert.update({ where: { alertId: open.alertId }, data: { email: data.email ?? open.email, lang: data.lang } });
    return prisma.stockAlert.create({ data: { productId: data.productId, userId: data.userId ?? null, email: data.email ?? null, lang: data.lang } });
  }

  /** Open alerts with their product (the job decides which are due). */
  open() {
    return prisma.stockAlert.findMany({
      where: { notifiedAt: null },
      include: { product: { select: { productId: true, name: true, nameEn: true, color: true, colorEn: true, size: true, stockQty: true, isActive: true } } },
    });
  }

  markNotified(alertIds: number[]) {
    return prisma.stockAlert.updateMany({ where: { alertId: { in: alertIds } }, data: { notifiedAt: new Date() } });
  }

  /** How many people wait per product (back office). */
  async waitingByProduct() {
    const rows = await prisma.stockAlert.groupBy({ by: ['productId'], where: { notifiedAt: null }, _count: true });
    return new Map(rows.map((r) => [r.productId, r._count]));
  }
}

export default new StockAlertRepository();
