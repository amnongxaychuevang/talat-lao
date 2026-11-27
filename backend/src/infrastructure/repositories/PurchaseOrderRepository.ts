import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import type { PurchaseOrderStatus } from '../../domain/purchaseOrders';

export interface PoLine { productId: number; qty: number; costPerUnit: number }

const include = {
  supplier: true,
  items: { include: { product: { select: { productId: true, sku: true, name: true, color: true, size: true } } }, orderBy: { itemId: 'asc' } },
  stockImports: { select: { importId: true, importNo: true, status: true } },
} as const;

class PurchaseOrderRepository {
  private generatePoNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `PO${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, supplierId, shopId, page = 1, limit = 20 }: { search?: string; status?: string; supplierId?: number; shopId?: number; page?: number; limit?: number }) {
    const where: any = {};
    if (shopId) where.shopId = shopId;
    if (status) where.status = status;
    if (supplierId) where.supplierId = supplierId;
    if (search) where.OR = [{ poNo: { contains: search } }, { supplier: { name: { contains: search } } }, { note: { contains: search } }];
    const [orders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.purchaseOrder.count({ where }),
    ]);
    return { orders, total, page, limit };
  }

  get(poId: number) {
    return prisma.purchaseOrder.findUnique({ where: { poId }, include });
  }

  create(data: { supplierId: number; shopId?: number | null; expectedAt?: Date | null; note?: string | null; createdBy: number; totalCost: number; items: PoLine[] }) {
    const { items, ...rest } = data;
    return prisma.purchaseOrder.create({ data: { ...rest, poNo: this.generatePoNo(), items: { create: items } }, include });
  }

  update(poId: number, data: { supplierId?: number; expectedAt?: Date | null; note?: string | null; totalCost?: number; items?: PoLine[] }) {
    const { items, ...rest } = data;
    return prisma.purchaseOrder.update({
      where: { poId },
      data: { ...rest, ...(items ? { items: { deleteMany: {}, create: items } } : {}) },
      include,
    });
  }

  /** Only from the status it is in now (two people cannot receive it twice). */
  async moveStatus(poId: number, from: PurchaseOrderStatus, to: PurchaseOrderStatus) {
    const stamp = to === 'sent' ? { sentAt: new Date() } : to === 'received' ? { receivedAt: new Date() } : {};
    const res = await prisma.purchaseOrder.updateMany({ where: { poId, status: from }, data: { status: to, ...stamp } });
    return res.count > 0;
  }
}

export default new PurchaseOrderRepository();
