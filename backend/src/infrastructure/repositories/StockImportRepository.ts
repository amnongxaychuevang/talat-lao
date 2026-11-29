import stockMovementRepository from './StockMovementRepository';
import type { StockMoveRef } from '../../domain/stockMoves';
import crypto from 'crypto';
import prisma, { Tx } from '../database/PrismaClient';
import { notFound } from '../../domain/errors';
import type { IStockImportRepository, ImportLine, ReviewDecision } from '../../domain/interfaces/IStockRepository';

const include = {
  items: { include: { product: { select: { productId: true, sku: true, name: true, costPrice: true, tracksExpiry: true } } }, orderBy: { itemId: 'asc' } },
  creator: { select: { userId: true, username: true } },
  approver: { select: { userId: true, username: true } },
  supplier: { select: { supplierId: true, name: true } },
  purchaseOrder: { select: { poId: true, poNo: true } },
} as const;

class StockImportRepository implements IStockImportRepository {
  transaction<T>(fn: (tx: Tx) => Promise<T>) {
    return prisma.$transaction(fn);
  }

  private generateImportNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `IM${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, shopId, page = 1, limit = 20 }: { search?: string; status?: string; shopId?: number; page?: number; limit?: number } = {}) {
    const where: any = {};
    if (shopId) where.shopId = shopId;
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

  async getById(importId: number, db: Tx = prisma) {
    const row = await db.stockImport.findUnique({ where: { importId }, include });
    if (!row) throw notFound('Stock import not found');
    return row;
  }

  async productCosts(productIds: number[], shopId?: number) {
    const products = await prisma.product.findMany({ where: { productId: { in: productIds }, ...(shopId ? { shopId } : {}) }, select: { productId: true, costPrice: true } });
    return new Map(products.map((p) => [p.productId, Number(p.costPrice)]));
  }

  async trackingExpiry(productIds: number[]) {
    const products = await prisma.product.findMany({ where: { productId: { in: productIds }, tracksExpiry: true }, select: { productId: true } });
    return new Set(products.map((p) => p.productId));
  }

  create({ items, note, createdBy, totalCost, supplierId, poId, shopId }: { items: ImportLine[]; note?: string; createdBy: number; totalCost: number; supplierId?: number | null; poId?: number | null; shopId: number }) {
    return prisma.stockImport.create({
      data: { importNo: this.generateImportNo(), note: note || null, createdBy, totalCost, supplierId: supplierId ?? null, poId: poId ?? null, shopId, items: { create: items } },
      include,
    });
  }

  update(importId: number, { items, note, totalCost, supplierId }: { items?: ImportLine[]; note?: string; totalCost?: number; supplierId?: number | null }) {
    const data: any = {};
    if (note !== undefined) data.note = note || null;
    if (supplierId !== undefined) data.supplierId = supplierId;
    if (items) Object.assign(data, { totalCost, items: { deleteMany: {}, create: items } });
    return prisma.stockImport.update({ where: { importId }, data, include });
  }

  async claimPending(importId: number, decision: ReviewDecision, adminId: number, db: Tx = prisma) {
    const res = await db.stockImport.updateMany({
      where: { importId, status: 'pending' },
      data: { status: decision, approvedBy: adminId, approvedAt: new Date() },
    });
    return res.count > 0;
  }

  async items(importId: number, db: Tx) {
    const rows = await db.stockImportItem.findMany({ where: { importId }, orderBy: { productId: 'asc' } });
    return rows.map((i) => ({ productId: i.productId, qty: i.qty, costPerUnit: Number(i.costPerUnit) }));
  }

  async shelf(productId: number, db: Tx) {
    const product = await db.product.findUniqueOrThrow({ where: { productId }, select: { stockQty: true, costPrice: true } });
    return { stockQty: product.stockQty, costPrice: Number(product.costPrice) };
  }

  async receive(productId: number, qty: number, newCost: number, db: Tx, ref?: StockMoveRef) {
    await db.product.update({ where: { productId }, data: { stockQty: { increment: qty }, costPrice: newCost } });
    await stockMovementRepository.record(productId, qty, ref, db);
  }
}

export default new StockImportRepository();
