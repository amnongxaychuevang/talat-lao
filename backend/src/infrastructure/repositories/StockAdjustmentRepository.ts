import stockMovementRepository from './StockMovementRepository';
import type { StockMoveRef } from '../../domain/stockMoves';
import crypto from 'crypto';
import prisma, { Tx } from '../database/PrismaClient';
import { notFound } from '../../domain/errors';
import type { AdjustmentLine, IStockAdjustmentRepository, ReviewDecision } from '../../domain/interfaces/IStockRepository';

const include = {
  items: { include: { product: { select: { productId: true, sku: true, name: true, stockQty: true, costPrice: true } } }, orderBy: { itemId: 'asc' } },
  creator: { select: { userId: true, username: true } },
  approver: { select: { userId: true, username: true } },
} as const;

class StockAdjustmentRepository implements IStockAdjustmentRepository {
  transaction<T>(fn: (tx: Tx) => Promise<T>) {
    return prisma.$transaction(fn);
  }

  private generateNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `AJ${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, reason, shopId, page = 1, limit = 20 }: { search?: string; status?: string; reason?: string; shopId?: number; page?: number; limit?: number } = {}) {
    const where: any = {};
    if (shopId) where.shopId = shopId;
    if (status) where.status = status;
    if (reason) where.reason = reason;
    if (search) {
      where.OR = [
        { adjustmentNo: { contains: search } },
        { note: { contains: search } },
        { items: { some: { product: { OR: [{ name: { contains: search } }, { sku: { contains: search } }] } } } },
      ];
    }
    const [adjustments, total] = await Promise.all([
      prisma.stockAdjustment.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, include }),
      prisma.stockAdjustment.count({ where }),
    ]);
    return { adjustments, total, page, limit };
  }

  async getById(adjustmentId: number, db: Tx = prisma) {
    const row = await db.stockAdjustment.findUnique({ where: { adjustmentId }, include });
    if (!row) throw notFound('Stock adjustment not found');
    return row;
  }

  countProducts(productIds: number[], shopId?: number) {
    return prisma.product.count({ where: { productId: { in: [...new Set(productIds)] }, ...(shopId ? { shopId } : {}) } });
  }

  create({ lines, reason, note, createdBy, shopId }: { lines: AdjustmentLine[]; reason: string; note?: string; createdBy: number; shopId: number }) {
    return prisma.stockAdjustment.create({
      data: {
        adjustmentNo: this.generateNo(),
        shopId,
        reason: reason as any,
        note: note || null,
        createdBy,
        items: { create: lines.map((l) => ({ productId: l.productId, qtyChange: l.qtyChange })) },
      },
      include,
    });
  }

  async claimPending(adjustmentId: number, decision: ReviewDecision, adminId: number, db: Tx = prisma) {
    const res = await db.stockAdjustment.updateMany({
      where: { adjustmentId, status: 'pending' },
      data: { status: decision, approvedBy: adminId, approvedAt: new Date() },
    });
    return res.count > 0;
  }

  async items(adjustmentId: number, db: Tx) {
    const rows = await db.stockAdjustmentItem.findMany({ where: { adjustmentId }, orderBy: { productId: 'asc' }, include: { product: true } });
    return rows.map((i) => ({ itemId: i.itemId, productId: i.productId, qtyChange: i.qtyChange, sku: i.product.sku, costPrice: Number(i.product.costPrice) }));
  }

  // Taking off is guarded in the same statement, so stock never goes below zero.
  async moveShelf(productId: number, qtyChange: number, db: Tx, ref?: StockMoveRef) {
    const moved = qtyChange < 0
      ? await db.product.updateMany({ where: { productId, stockQty: { gte: -qtyChange } }, data: { stockQty: { decrement: -qtyChange } } })
      : await db.product.updateMany({ where: { productId }, data: { stockQty: { increment: qtyChange } } });
    if (moved.count > 0) await stockMovementRepository.record(productId, qtyChange, ref, db);
    return moved.count > 0;
  }

  async setItemCost(itemId: number, costPerUnit: number, db: Tx) {
    await db.stockAdjustmentItem.update({ where: { itemId }, data: { costPerUnit } });
  }

  async setTotalValue(adjustmentId: number, totalValue: number, db: Tx) {
    await db.stockAdjustment.update({ where: { adjustmentId }, data: { totalValue } });
  }

  async deletePending(adjustmentId: number) {
    await prisma.stockAdjustment.deleteMany({ where: { adjustmentId, status: 'pending' } });
  }
}

export default new StockAdjustmentRepository();
