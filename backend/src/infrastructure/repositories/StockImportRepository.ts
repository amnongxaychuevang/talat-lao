import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import { fail, notFound } from '../../domain/errors';
import { round2 } from '../../domain/money';
import { weightedAverageCost } from '../../domain/stockCost';

export interface ImportLineInput {
  productId: number;
  qty: number;
  costPerUnit?: number; // admin only
}

const include = {
  items: { include: { product: { select: { productId: true, sku: true, name: true, costPrice: true } } }, orderBy: { itemId: 'asc' } },
  creator: { select: { userId: true, username: true } },
  approver: { select: { userId: true, username: true } },
} as const;

class StockImportRepository {
  private generateImportNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `IM${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, page = 1, limit = 20 }: { search?: string; status?: string; page?: number; limit?: number } = {}) {
    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { importNo: { contains: search } },
        { note: { contains: search } },
        { items: { some: { product: { OR: [{ name: { contains: search } }, { sku: { contains: search } }] } } } },
      ];
    }
    const [imports, total] = await Promise.all([
      prisma.stockImport.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, include }),
      prisma.stockImport.count({ where }),
    ]);
    return { imports, total, page, limit };
  }

  async getById(importId: number) {
    const row = await prisma.stockImport.findUnique({ where: { importId }, include });
    if (!row) throw notFound('Stock import not found');
    return row;
  }

  // Cost defaults to the product's current cost, or the line's previous cost when editing.
  private async buildLines(lines: ImportLineInput[], canSetCost: boolean, previousCost = new Map<number, number>()) {
    const products = await prisma.product.findMany({ where: { productId: { in: lines.map((l) => l.productId) } } });
    const byId = new Map(products.map((p) => [p.productId, p]));
    return lines.map((line) => {
      const product = byId.get(line.productId);
      if (!product) throw notFound(`Product ${line.productId} not found`);
      const cost = canSetCost && line.costPerUnit !== undefined
        ? Number(line.costPerUnit)
        : previousCost.get(line.productId) ?? Number(product.costPrice);
      return { productId: line.productId, qty: line.qty, costPerUnit: cost };
    });
  }

  async create({ lines, note, createdBy, canSetCost }: { lines: ImportLineInput[]; note?: string; createdBy: number; canSetCost: boolean }) {
    const items = await this.buildLines(lines, canSetCost);
    return prisma.stockImport.create({
      data: {
        importNo: this.generateImportNo(),
        note: note || null,
        createdBy,
        totalCost: round2(items.reduce((t, i) => t + i.costPerUnit * i.qty, 0)),
        items: { create: items },
      },
      include,
    });
  }

  async update(importId: number, { lines, note, canSetCost }: { lines?: ImportLineInput[]; note?: string; canSetCost: boolean }) {
    const current = await this.getById(importId);
    if (current.status !== 'pending') throw fail('Only pending imports can be edited', 409);

    const data: any = {};
    if (note !== undefined) data.note = note || null;
    if (lines) {
      const previousCost = new Map(current.items.map((i) => [i.productId, Number(i.costPerUnit)]));
      const items = await this.buildLines(lines, canSetCost, previousCost);
      data.totalCost = round2(items.reduce((t, i) => t + i.costPerUnit * i.qty, 0));
      data.items = { deleteMany: {}, create: items };
    }
    return prisma.stockImport.update({ where: { importId }, data, include });
  }

  // Stock goes up and product cost becomes the weighted average of shelf stock and this round.
  async approve(importId: number, adminId: number) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.stockImport.updateMany({
        where: { importId, status: 'pending' },
        data: { status: 'approved', approvedBy: adminId, approvedAt: new Date() },
      });
      if (claimed.count === 0) throw fail('Stock import is not pending', 409);

      const items = await tx.stockImportItem.findMany({ where: { importId }, orderBy: { productId: 'asc' } });
      for (const item of items) {
        const product = await tx.product.findUniqueOrThrow({ where: { productId: item.productId } });
        await tx.product.update({
          where: { productId: item.productId },
          data: {
            stockQty: { increment: item.qty },
            costPrice: weightedAverageCost(product.stockQty, Number(product.costPrice), item.qty, Number(item.costPerUnit)),
          },
        });
      }
      return tx.stockImport.findUniqueOrThrow({ where: { importId }, include });
    });
  }

  async reject(importId: number, adminId: number) {
    const res = await prisma.stockImport.updateMany({
      where: { importId, status: 'pending' },
      data: { status: 'rejected', approvedBy: adminId, approvedAt: new Date() },
    });
    if (res.count === 0) throw fail('Stock import is not pending', 409);
    return this.getById(importId);
  }
}

export default new StockImportRepository();
