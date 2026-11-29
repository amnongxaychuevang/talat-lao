import stockMovementRepository from './StockMovementRepository';
import type { StockMoveRef } from '../../domain/stockMoves';
import crypto from 'crypto';
import prisma, { Tx } from '../database/PrismaClient';
import { fail, notFound } from '../../domain/errors';
import type { IOrderRepository, OrderLineInput } from '../../domain/interfaces/IOrderRepository';

export const orderInclude = {
  shop: { select: { shopId: true, name: true, nameEn: true, slug: true } },
  items: { include: { product: { select: { productId: true, sku: true, name: true, nameEn: true, imageUrl: true } }, review: { select: { rating: true, comment: true } } }, orderBy: { itemId: 'asc' } },
  customer: { select: { userId: true, username: true, fullName: true, phone: true } },
  creator: { select: { userId: true, username: true } },
  confirmer: { select: { userId: true, username: true } },
  returns: { include: { items: true, creator: { select: { username: true } } }, orderBy: { createdAt: 'asc' } },
} as const;

export type { OrderLineInput };

export interface OrderListQuery {
  shopId?: number;
  search?: string;
  status?: string;
  statuses?: string[];
  slipStatus?: string;
  /** Delivered or on the way, paid on delivery, money not with the shop yet. */
  codPending?: boolean;
  customerId?: number;
  // Pack team may only search by order and tracking number.
  limitedSearch?: boolean;
  page?: number;
  limit?: number;
}

class OrderRepository implements IOrderRepository {
  transaction<T>(fn: (tx: Tx) => Promise<T>) {
    return prisma.$transaction(fn, { timeout: 20000 });
  }

  generateOrderNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `SO${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  findById(orderId: number, db: Tx = prisma) {
    return db.order.findUnique({ where: { orderId }, include: orderInclude });
  }

  async getById(orderId: number, db: Tx = prisma) {
    const order = await this.findById(orderId, db);
    if (!order) throw notFound('Order not found');
    return order;
  }

  findByOrderNo(orderNo: string) {
    return prisma.order.findUnique({ where: { orderNo }, include: orderInclude });
  }

  async list({ shopId, search = '', status, statuses, slipStatus, codPending, customerId, limitedSearch = false, page = 1, limit = 20 }: OrderListQuery = {}) {
    const where: any = {};
    if (shopId) where.shopId = shopId;
    if (customerId) where.customerId = customerId;
    if (slipStatus) where.slipStatus = slipStatus;
    if (codPending) Object.assign(where, { paymentMethod: 'cod', paidAt: null, status: { not: 'cancelled' } });
    if (status) where.status = status;
    else if (statuses) where.status = { in: statuses };
    if (search) {
      where.OR = [
        { orderNo: { contains: search } },
        { trackingNo: { contains: search } },
        ...(limitedSearch ? [] : [
          { recipientName: { contains: search } },
          { contactPhone: { contains: search } },
          { customer: { username: { contains: search } } },
        ]),
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, include: orderInclude }),
      prisma.order.count({ where }),
    ]);
    return { orders, total, page, limit };
  }

  /**
   * What happened after `since`, for the back office alerts: online orders,
   * slips sent, and bills the admin passed to packing. Newest first, capped.
   */
  async activitySince(since: Date, { packOnly = false, shopId }: { packOnly?: boolean; shopId?: number } = {}) {
    const select = { orderId: true, orderNo: true, recipientName: true, totalAmount: true, createdAt: true, slipUploadedAt: true, confirmedAt: true } as const;
    const take = 10;
    const shopFilter = shopId ? { shopId } : {};
    const [newOrders, newSlips, toPack] = await Promise.all([
      packOnly ? [] : prisma.order.findMany({ where: { ...shopFilter, createdAt: { gt: since }, channel: 'online' }, select, orderBy: { createdAt: 'desc' }, take }),
      packOnly ? [] : prisma.order.findMany({ where: { ...shopFilter, slipUploadedAt: { gt: since }, slipStatus: { in: ['pending_review', 'verified'] } }, select, orderBy: { slipUploadedAt: 'desc' }, take }),
      packOnly ? prisma.order.findMany({ where: { ...shopFilter, confirmedAt: { gt: since }, status: 'confirmed' }, select, orderBy: { confirmedAt: 'desc' }, take }) : [],
    ]);
    return { newOrders, newSlips, toPack };
  }

  async countByStatus(shopId?: number) {
    const rows = await prisma.order.groupBy({ by: ['status'], where: shopId ? { shopId } : undefined, _count: { _all: true } });
    return Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Record<string, number>;
  }

  // ─── Stock ───────────────────────────────────────────────
  // Products in id order so two orders never lock each other.
  async productsForSale(productIds: number[], db: Tx) {
    const products = await db.product.findMany({ where: { productId: { in: productIds } }, orderBy: { productId: 'asc' } });
    if (products.length !== new Set(productIds).size) throw notFound('Some products were not found');
    return new Map(products.map((p) => [p.productId, p]));
  }

  async shopsForSale(shopIds: number[], db: Tx) {
    const shops = await db.shop.findMany({
      where: { shopId: { in: [...new Set(shopIds)] } },
      select: { shopId: true, name: true, isActive: true, deletedAt: true, planEndsAt: true },
    });
    return new Map(shops.map((s) => [s.shopId, { shopId: s.shopId, name: s.name, isActive: s.isActive, deleted: !!s.deletedAt, planEndsAt: s.planEndsAt }]));
  }

  /** Positive delta takes stock, negative puts it back. Atomic: fails instead of going below zero. Logged on the stock card. */
  async moveStock(deltas: Map<number, number>, db: Tx, ref?: StockMoveRef) {
    for (const productId of [...deltas.keys()].sort((a, b) => a - b)) {
      const delta = deltas.get(productId)!;
      if (delta > 0) {
        const res = await db.product.updateMany({
          where: { productId, stockQty: { gte: delta } },
          data: { stockQty: { decrement: delta } },
        });
        if (res.count === 0) {
          const product = await db.product.findUnique({ where: { productId }, select: { name: true } });
          throw fail(`Insufficient stock for product: ${product?.name ?? productId}`, 409);
        }
        await stockMovementRepository.record(productId, -delta, ref, db);
      } else if (delta < 0) {
        await db.product.update({ where: { productId }, data: { stockQty: { increment: -delta } } });
        await stockMovementRepository.record(productId, -delta, ref, db);
      }
    }
  }

  // ─── Writes ──────────────────────────────────────────────
  create(data: any, lines: OrderLineInput[], db: Tx) {
    return db.order.create({
      data: {
        ...data,
        items: { create: lines.map(({ itemId, ...line }) => line as any) },
      },
      include: orderInclude,
    });
  }

  update(orderId: number, data: any, db: Tx = prisma) {
    return db.order.update({ where: { orderId }, data, include: orderInclude });
  }

  // Keeps listed lines (by itemId), adds new ones, removes the rest.
  async replaceItems(orderId: number, lines: OrderLineInput[], db: Tx) {
    const keep = lines.filter((l) => l.itemId).map((l) => l.itemId as number);
    await db.orderItem.deleteMany({ where: { orderId, itemId: { notIn: keep.length ? keep : [0] } } });
    for (const { itemId, ...line } of lines) {
      if (itemId) await db.orderItem.update({ where: { itemId }, data: line as any });
      else await db.orderItem.create({ data: { ...(line as any), orderId } });
    }
  }

  delete(orderId: number, db: Tx) {
    return db.order.delete({ where: { orderId } });
  }

  // ─── Slip checks ─────────────────────────────────────────
  findOtherWithSlipHash(slipHash: string, orderId: number) {
    return prisma.order.findFirst({ where: { slipHash, orderId: { not: orderId }, slipStatus: { not: 'rejected' } } });
  }

  findOtherWithPaymentRef(paymentRef: string, orderId: number) {
    return prisma.order.findFirst({ where: { paymentRef, orderId: { not: orderId } } });
  }

  async listUnpaidOnlineBefore(cutoff: Date) {
    const rows = await prisma.order.findMany({
      where: { status: 'pending_payment', channel: 'online', paymentMethod: 'transfer', slipStatus: { in: ['none', 'rejected'] }, createdAt: { lte: cutoff } },
      select: { orderId: true },
      orderBy: { orderId: 'asc' },
    });
    return rows.map((r) => r.orderId);
  }
}

export default new OrderRepository();
