import crypto from 'crypto';
import prisma, { Tx } from '../database/PrismaClient';
import type { IReturnRepository, ReturnItemInput } from '../../domain/interfaces/IReturnRepository';

class ReturnRepository implements IReturnRepository {
  transaction<T>(fn: (tx: Tx) => Promise<T>) {
    return prisma.$transaction(fn, { timeout: 20000 });
  }

  generateReturnNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `RT${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async returnedQtyByItem(orderId: number, db: Tx = prisma) {
    const rows = await db.orderReturnItem.groupBy({ by: ['orderItemId'], where: { ret: { orderId } }, _sum: { qty: true } });
    return new Map(rows.map((r) => [r.orderItemId, r._sum.qty ?? 0]));
  }

  async refundedSoFar(orderId: number, db: Tx = prisma) {
    const res = await db.orderReturn.aggregate({ where: { orderId }, _sum: { refundAmount: true } });
    return Number(res._sum.refundAmount ?? 0);
  }

  create(data: Parameters<IReturnRepository['create']>[0], items: ReturnItemInput[], db: Tx = prisma) {
    return db.orderReturn.create({ data: { ...data, items: { create: items } }, include: { items: true } });
  }
}

export default new ReturnRepository();
