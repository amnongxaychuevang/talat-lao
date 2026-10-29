import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import { fail, notFound } from '../../domain/errors';
import { round2 } from '../../domain/money';

export interface AdjustmentLineInput {
  productId: number;
  /** Minus takes pieces off the shelf, plus puts found pieces back. */
  qtyChange: number;
}

const include = {
  items: { include: { product: { select: { productId: true, sku: true, name: true, stockQty: true, costPrice: true } } }, orderBy: { itemId: 'asc' } },
  creator: { select: { userId: true, username: true } },
  approver: { select: { userId: true, username: true } },
} as const;

class StockAdjustmentRepository {
  private generateNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `AJ${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, reason, page = 1, limit = 20 }: { search?: string; status?: string; reason?: string; page?: number; limit?: number } = {}) {
    const where: any = {};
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

  async getById(adjustmentId: number) {
    const row = await prisma.stockAdjustment.findUnique({ where: { adjustmentId }, include });
    if (!row) throw notFound('Stock adjustment not found');
    return row;
  }

  async create({ lines, reason, note, createdBy }: { lines: AdjustmentLineInput[]; reason: string; note?: string; createdBy: number }) {
    const ids = [...new Set(lines.map((l) => l.productId))];
    if (ids.length !== lines.length) throw fail('Each product can appear only once');
    if (lines.some((l) => !l.qtyChange)) throw fail('Quantity change cannot be 0');
    const found = await prisma.product.count({ where: { productId: { in: ids } } });
    if (found !== ids.length) throw notFound('Some products were not found');
    return prisma.stockAdjustment.create({
      data: {
        adjustmentNo: this.generateNo(),
        reason: reason as any,
        note: note || null,
        createdBy,
        items: { create: lines.map((l) => ({ productId: l.productId, qtyChange: l.qtyChange })) },
      },
      include,
    });
  }

  // Stock moves now, at today's cost. Taking more than is on the shelf is refused.
  async approve(adjustmentId: number, adminId: number) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.stockAdjustment.updateMany({
        where: { adjustmentId, status: 'pending' },
        data: { status: 'approved', approvedBy: adminId, approvedAt: new Date() },
      });
      if (claimed.count === 0) throw fail('Stock adjustment is not pending', 409);

      // Product id order so two approvals never lock each other.
      const items = await tx.stockAdjustmentItem.findMany({ where: { adjustmentId }, orderBy: { productId: 'asc' }, include: { product: true } });
      let total = 0;
      for (const item of items) {
        const moved = item.qtyChange < 0
          ? await tx.product.updateMany({ where: { productId: item.productId, stockQty: { gte: -item.qtyChange } }, data: { stockQty: { decrement: -item.qtyChange } } })
          : await tx.product.updateMany({ where: { productId: item.productId }, data: { stockQty: { increment: item.qtyChange } } });
        if (moved.count === 0) throw fail(`Not enough stock of ${item.product.sku} to take ${-item.qtyChange} off`, 409);
        const cost = Number(item.product.costPrice);
        total += cost * item.qtyChange;
        await tx.stockAdjustmentItem.update({ where: { itemId: item.itemId }, data: { costPerUnit: cost } });
      }
      return tx.stockAdjustment.update({ where: { adjustmentId }, data: { totalValue: round2(total) }, include });
    });
  }

  /** Only for an adjustment that never took effect (an admin's that could not be applied). */
  async deletePending(adjustmentId: number) {
    await prisma.stockAdjustment.deleteMany({ where: { adjustmentId, status: 'pending' } });
  }

  async reject(adjustmentId: number, adminId: number) {
    const res = await prisma.stockAdjustment.updateMany({
      where: { adjustmentId, status: 'pending' },
      data: { status: 'rejected', approvedBy: adminId, approvedAt: new Date() },
    });
    if (res.count === 0) throw fail('Stock adjustment is not pending', 409);
    return this.getById(adjustmentId);
  }
}

export default new StockAdjustmentRepository();
