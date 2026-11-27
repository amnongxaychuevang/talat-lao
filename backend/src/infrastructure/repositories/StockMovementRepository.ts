import prisma, { Tx } from '../database/PrismaClient';
import type { StockMoveRef } from '../../domain/stockMoves';

class StockMovementRepository {
  /** Logs one change right after it happened (the balance is read back from the product). */
  async record(productId: number, qtyChange: number, ref: StockMoveRef | undefined, db: Tx = prisma) {
    if (!qtyChange) return;
    const product = await db.product.findUnique({ where: { productId }, select: { stockQty: true } });
    await db.stockMovement.create({
      data: {
        productId, qtyChange, balanceAfter: product?.stockQty ?? 0,
        reason: ref?.reason ?? 'manual', docNo: ref?.docNo ?? null, userId: ref?.userId ?? null,
      },
    });
  }

  /** A product's card, newest first (optionally between dates). */
  async list(productId: number, { from, to, page = 1, limit = 50 }: { from?: Date; to?: Date; page?: number; limit?: number }) {
    const where = { productId, ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}) };
    const [movements, total, all] = await Promise.all([
      prisma.stockMovement.findMany({ where, orderBy: [{ createdAt: 'desc' }, { movementId: 'desc' }], skip: (page - 1) * limit, take: limit }),
      prisma.stockMovement.count({ where }),
      prisma.stockMovement.findMany({ where, select: { qtyChange: true } }),
    ]);
    const users = await prisma.user.findMany({ where: { userId: { in: [...new Set(movements.map((m) => m.userId).filter((x): x is number => !!x))] } }, select: { userId: true, username: true } });
    const name = new Map(users.map((u) => [u.userId, u.username]));
    return { movements: movements.map((m) => ({ ...m, username: m.userId ? name.get(m.userId) ?? null : null })), total, page, limit, all };
  }
}

export default new StockMovementRepository();
