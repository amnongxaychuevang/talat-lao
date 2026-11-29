import { Prisma } from '@prisma/client';
import prisma from '../database/PrismaClient';
import { PAID_STATUSES } from '../../domain/orderRules';
import { round2 } from '../../domain/money';
import { notFound } from '../../domain/errors';
import { SHOP_UTC_OFFSET_SQL, dayKeysBetween } from '../../domain/shopTime';

export interface DateRange {
  from: Date;
  to: Date; // exclusive
  fromKey: string;
  toKey: string;
}

// Money is counted on the day it arrived (paid_at), falling back to the order date.
const PAID = Prisma.sql`COALESCE(o.paid_at, o.created_at)`;
// Stored in UTC; grouped by the shop's calendar day.
const PAID_DAY = Prisma.sql`DATE(CONVERT_TZ(COALESCE(o.paid_at, o.created_at), '+00:00', ${SHOP_UTC_OFFSET_SQL}))`;
const paidStatuses = Prisma.join(PAID_STATUSES);
const FAR_FUTURE = new Date(Date.UTC(9999, 11, 31));

// DATE() comes back as midnight UTC of that day.
const dayKey = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
const orderShopSql = (shopId?: number) => (shopId ? Prisma.sql`AND o.shop_id = ${shopId}` : Prisma.empty);
const productShopSql = (shopId?: number) => (shopId ? Prisma.sql`AND p.shop_id = ${shopId}` : Prisma.empty);

class ReportRepository {
  private async sales(range: DateRange, shopId?: number) {
    const [row] = await prisma.$queryRaw<any[]>`
      SELECT COUNT(*) AS orders,
             COALESCE(SUM(o.subtotal), 0) AS subtotal,
             COALESCE(SUM(o.discount), 0) AS discount,
             COALESCE(SUM(o.shipping_cost), 0) AS shipping,
             COALESCE(SUM(o.total_amount), 0) AS received,
             COUNT(DISTINCT o.customer_id) AS buyers
      FROM orders o
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}`;
    const [cost] = await prisma.$queryRaw<any[]>`
      SELECT COALESCE(SUM(i.cost_price * i.qty), 0) AS cogs
      FROM order_items i JOIN orders o ON o.order_id = i.order_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}`;
    const back = await this.returnsIn(range, shopId);
    return {
      orders: Number(row.orders),
      // goods after discount, no shipping; less what came back in the period
      netSales: round2(Number(row.subtotal) - Number(row.discount) - back.goodsValue),
      returns: back.goodsValue,
      damagedCost: back.damagedCost,
      discount: round2(row.discount),
      shipping: round2(row.shipping),
      received: round2(row.received), // what customers transferred
      buyers: Number(row.buyers),
      cogs: round2(Number(cost.cogs) - back.costValue),
    };
  }

  /** Goods brought back in the period: the sale and cost taken back, and the cost written off as damaged. */
  private async returnsIn(range: DateRange, shopId?: number) {
    const res = await prisma.orderReturn.aggregate({
      where: { createdAt: { gte: range.from, lt: range.to }, ...(shopId ? { order: { shopId } } : {}) },
      _sum: { goodsValue: true, costValue: true, damagedCost: true },
    });
    return { goodsValue: round2(res._sum.goodsValue), costValue: round2(res._sum.costValue), damagedCost: round2(res._sum.damagedCost) };
  }

  private async approvedExpenses(range: DateRange, shopId?: number) {
    const res = await prisma.expense.aggregate({
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to }, ...(shopId ? { shopId } : {}) },
      _sum: { amount: true },
    });
    return round2(res._sum.amount);
  }

  // Approved stock adjustments: what was written off (damaged, lost…) minus pieces found again, at cost.
  private async stockWriteOff(range: DateRange, shopId?: number) {
    const res = await prisma.stockAdjustment.aggregate({
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to }, ...(shopId ? { shopId } : {}) },
      _sum: { totalValue: true },
    });
    return round2(-Number(res._sum.totalValue ?? 0));
  }

  async stockValue(shopId?: number) {
    const [row] = await prisma.$queryRaw<any[]>`
      SELECT COALESCE(SUM(p.cost_price * p.stock_qty), 0) AS value, COALESCE(SUM(p.stock_qty), 0) AS pieces, COUNT(*) AS skus
      FROM products p
      WHERE 1=1 ${productShopSql(shopId)}`;
    return { stockValue: round2(row.value), stockPieces: Number(row.pieces), skuCount: Number(row.skus) };
  }

  async summary(range: DateRange, shopId?: number) {
    const [sales, expenses, stockWriteOff, stock, cashBalance, totalCustomers, newCustomers] = await Promise.all([
      this.sales(range, shopId),
      this.approvedExpenses(range, shopId),
      this.stockWriteOff(range, shopId),
      this.stockValue(shopId),
      this.balanceBefore(FAR_FUTURE, shopId),
      prisma.user.count({ where: { role: 'customer' } }),
      prisma.user.count({ where: { role: 'customer', createdAt: { gte: range.from, lt: range.to } } }),
    ]);
    const grossProfit = round2(sales.netSales - sales.cogs);
    return {
      netSales: sales.netSales,
      discount: sales.discount,
      shippingCollected: sales.shipping,
      moneyReceived: sales.received,
      costOfGoods: sales.cogs,
      grossProfit,
      grossMargin: sales.netSales > 0 ? round2((grossProfit / sales.netSales) * 100) : 0,
      expenses,
      // Damaged goods brought back count with the stock written off.
      stockWriteOff: round2(stockWriteOff + sales.damagedCost),
      returns: sales.returns,
      netProfit: round2(grossProfit - expenses - stockWriteOff - sales.damagedCost),
      orderCount: sales.orders,
      averageOrderValue: sales.orders > 0 ? round2(sales.netSales / sales.orders) : 0,
      buyingCustomers: sales.buyers,
      totalCustomers,
      newCustomers,
      ...stock,
      cashBalance,
    };
  }

  // Per-day sales and profit for the chart; days without sales are 0.
  async daily(range: DateRange, shopId?: number) {
    const sales = await prisma.$queryRaw<any[]>`
      SELECT ${PAID_DAY} AS day, COUNT(*) AS orders, COALESCE(SUM(o.subtotal - o.discount), 0) AS netSales
      FROM orders o
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}
      GROUP BY day`;
    const costs = await prisma.$queryRaw<any[]>`
      SELECT ${PAID_DAY} AS day, COALESCE(SUM(i.cost_price * i.qty), 0) AS cogs
      FROM order_items i JOIN orders o ON o.order_id = i.order_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}
      GROUP BY day`;

    const backs = await prisma.$queryRaw<any[]>`
      SELECT DATE(CONVERT_TZ(r.created_at, '+00:00', ${SHOP_UTC_OFFSET_SQL})) AS day,
             COALESCE(SUM(r.goods_value), 0) AS goods, COALESCE(SUM(r.cost_value), 0) AS cost
      FROM order_returns r JOIN orders o ON o.order_id = r.order_id
      WHERE r.created_at >= ${range.from} AND r.created_at < ${range.to} ${orderShopSql(shopId)}
      GROUP BY day`;

    const salesByDay = new Map(sales.map((s) => [dayKey(s.day), s]));
    const costByDay = new Map(costs.map((c) => [dayKey(c.day), Number(c.cogs)]));
    const backByDay = new Map(backs.map((b) => [dayKey(b.day), b]));
    return dayKeysBetween(range.fromKey, range.toKey).map((key) => {
      // A return takes the sale and its cost back on the day the goods came in.
      const netSales = round2(Number(salesByDay.get(key)?.netSales ?? 0) - Number(backByDay.get(key)?.goods ?? 0));
      const cogs = round2(Number(costByDay.get(key) ?? 0) - Number(backByDay.get(key)?.cost ?? 0));
      return { day: key, orders: Number(salesByDay.get(key)?.orders || 0), netSales, costOfGoods: cogs, grossProfit: round2(netSales - cogs) };
    });
  }

  /** Goods sold per category (line prices, freebies and claims not counted), biggest first. */
  async salesByCategory(range: DateRange, shopId?: number) {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT c.category_id AS categoryId, c.name, c.name_en AS nameEn,
             SUM(CASE WHEN i.status IN ('freebie', 'claim') THEN 0 ELSE i.qty * i.unit_price END) AS sales,
             SUM(CASE WHEN i.status IN ('freebie', 'claim') THEN 0 ELSE i.qty END) AS qty
      FROM order_items i
      JOIN orders o ON o.order_id = i.order_id
      JOIN products p ON p.product_id = i.product_id
      LEFT JOIN categories c ON c.category_id = p.category_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}
      GROUP BY c.category_id, c.name, c.name_en
      ORDER BY sales DESC`;
    return rows.map((r) => ({
      categoryId: r.categoryId == null ? null : Number(r.categoryId),
      name: r.name ?? null,
      nameEn: r.nameEn ?? null,
      sales: round2(r.sales),
      qty: Number(r.qty),
    }));
  }

  /** Net sales and bills per channel: online checkout vs. bills keyed in at the shop (POS). */
  async salesByChannel(range: DateRange, shopId?: number) {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT o.channel, COUNT(*) AS orders, COALESCE(SUM(o.subtotal - o.discount), 0) AS netSales
      FROM orders o
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}
      GROUP BY o.channel`;
    const by = new Map(rows.map((r) => [String(r.channel), r]));
    return (['online', 'staff'] as const).map((channel) => ({
      channel,
      orders: Number(by.get(channel)?.orders || 0),
      netSales: round2(by.get(channel)?.netSales),
    }));
  }

  async topProducts(range: DateRange, limit = 20, shopId?: number) {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT p.product_id AS productId, p.sku, p.name, p.name_en AS nameEn, p.color, p.color_en AS colorEn, p.size,
             s.name AS shopName,
             SUM(i.qty) AS qty,
             SUM(CASE WHEN i.status IN ('freebie', 'claim') THEN 0 ELSE i.qty * i.unit_price END) AS sales,
             SUM(i.qty * i.cost_price) AS cost
      FROM order_items i
      JOIN orders o ON o.order_id = i.order_id
      JOIN products p ON p.product_id = i.product_id
      LEFT JOIN shops s ON s.shop_id = p.shop_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to} ${orderShopSql(shopId)}
      GROUP BY p.product_id, p.sku, p.name, p.name_en, p.color, p.color_en, p.size, s.name
      ORDER BY qty DESC
      LIMIT ${limit}`;
    return rows.map((r, i) => ({
      rank: i + 1,
      productId: Number(r.productId),
      sku: r.sku,
      name: r.name,
      nameEn: r.nameEn ?? null,
      color: r.color ?? null,
      colorEn: r.colorEn ?? null,
      size: r.size ?? null,
      shopName: r.shopName ?? null,
      qty: Number(r.qty),
      sales: round2(r.sales),
      cost: round2(r.cost),
      profit: round2(Number(r.sales) - Number(r.cost)),
    }));
  }

  async stock({ search = '', shopId, page, limit }: { search?: string; shopId?: number; page?: number; limit?: number } = {}) {
    const where: any = {
      ...(shopId ? { shopId } : {}),
      ...(search ? { OR: [{ name: { contains: search } }, { sku: { contains: search } }] } : {}),
    };
    const [products, total, summary] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
        include: { category: { select: { name: true, nameEn: true } } },
        ...(page && limit ? { skip: (page - 1) * limit, take: limit } : {}),
      }),
      prisma.product.count({ where }),
      this.stockValue(shopId),
    ]);
    const items = products.map((p) => ({
      productId: p.productId,
      sku: p.sku,
      name: p.name,
      nameEn: p.nameEn ?? null,
      color: p.color ?? null,
      colorEn: p.colorEn ?? null,
      size: p.size ?? null,
      category: p.category?.name ?? null,
      categoryEn: p.category?.nameEn ?? null,
      stockQty: p.stockQty,
      costPrice: Number(p.costPrice),
      standardPrice: Number(p.standardPrice),
      stockValue: round2(Number(p.costPrice) * p.stockQty),
    }));
    return { ...summary, total, page: page ?? 1, limit: limit ?? total, items };
  }

  async expensesByCategory(range: DateRange, shopId?: number) {
    const rows = await prisma.expense.groupBy({
      by: ['category'],
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to }, ...(shopId ? { shopId } : {}) },
      _sum: { amount: true },
      _count: { _all: true },
    });
    const byCategory = rows
      .map((r) => ({ category: r.category, count: r._count._all, total: round2(r._sum.amount) }))
      .sort((a, b) => b.total - a.total);
    return { total: round2(byCategory.reduce((t, r) => t + r.total, 0)), byCategory };
  }

  // ─── Cash ledger: like the shop's bank statement ─────────
  // In: customer payments, owner deposits/opening balance. Out: approved stock buys, approved expenses, withdrawals.
  private async entries(from: Date, to: Date, shopId?: number) {
    const shopWhere = shopId ? { shopId } : {};
    const [orders, refunds, returns, imports, expenses, adjustments] = await Promise.all([
      // Money received stays on the day it came in, even if the bill was cancelled later (the refund is its own line).
      prisma.$queryRaw<any[]>`
        SELECT o.order_id AS id, o.order_no AS ref, o.total_amount AS amount, ${PAID} AS date
        FROM orders o
        WHERE (o.status IN (${paidStatuses}) OR (o.status = 'cancelled' AND o.paid_at IS NOT NULL))
          AND (o.payment_method <> 'cod' OR o.paid_at IS NOT NULL) -- COD cash counts once the courier paid it over
          AND ${PAID} >= ${from} AND ${PAID} < ${to} ${orderShopSql(shopId)}`,
      prisma.order.findMany({
        where: { refundedAt: { gte: from, lt: to }, ...shopWhere },
        select: { orderId: true, orderNo: true, refundAmount: true, refundedAt: true, refundNote: true },
      }),
      prisma.orderReturn.findMany({
        where: { createdAt: { gte: from, lt: to }, refundAmount: { gt: 0 }, ...(shopId ? { order: { shopId } } : {}) },
        select: { orderId: true, returnNo: true, refundAmount: true, createdAt: true, note: true, order: { select: { orderNo: true } } },
      }),
      prisma.stockImport.findMany({
        where: { status: 'approved', approvedAt: { gte: from, lt: to }, ...shopWhere },
        select: { importId: true, importNo: true, totalCost: true, approvedAt: true },
      }),
      prisma.expense.findMany({
        where: { status: 'approved', approvedAt: { gte: from, lt: to }, ...shopWhere },
        select: { expenseId: true, expenseNo: true, title: true, category: true, amount: true, approvedAt: true },
      }),
      prisma.$queryRaw<any[]>`
        SELECT adjustment_id AS adjustmentId, type, amount, note, occurred_at AS occurredAt
        FROM cash_adjustments
        WHERE occurred_at >= ${from} AND occurred_at < ${to}
        ${shopId ? Prisma.sql`AND (shop_id = ${shopId} OR (shop_id IS NULL AND ${shopId} = 1))` : Prisma.empty}`,
    ]);

    return [
      ...orders.map((o) => ({ date: new Date(o.date), type: 'order', refId: Number(o.id), ref: o.ref, label: null, amount: Number(o.amount) })),
      ...refunds.map((r) => ({ date: r.refundedAt!, type: 'refund', refId: r.orderId, ref: r.orderNo, label: r.refundNote, amount: -Number(r.refundAmount) })),
      ...returns.map((r) => ({ date: r.createdAt, type: 'refund', refId: r.orderId, ref: r.order.orderNo, label: [r.returnNo, r.note].filter(Boolean).join(' · '), amount: -Number(r.refundAmount) })),
      ...imports.map((i) => ({ date: i.approvedAt!, type: 'stock_import', refId: i.importId, ref: i.importNo, label: null, amount: -Number(i.totalCost) })),
      ...expenses.map((e) => ({ date: e.approvedAt!, type: 'expense', refId: e.expenseId, ref: e.expenseNo, label: e.title, category: e.category, amount: -Number(e.amount) })),
      ...adjustments.map((a) => ({
        date: a.occurredAt, type: a.type, refId: a.adjustmentId, ref: null, label: a.note,
        amount: a.type === 'withdraw' ? -Number(a.amount) : Number(a.amount),
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  private async balanceBefore(date: Date, shopId?: number) {
    const rows = await this.entries(new Date(0), date, shopId);
    return round2(rows.reduce((t, e) => t + e.amount, 0));
  }

  async cashLedger(range: DateRange, shopId?: number) {
    const openingBalance = await this.balanceBefore(range.from, shopId);
    const rows = await this.entries(range.from, range.to, shopId);
    let balance = openingBalance;
    let moneyIn = 0;
    let moneyOut = 0;
    const entries = rows.map((e) => {
      balance = round2(balance + e.amount);
      if (e.amount >= 0) moneyIn += e.amount;
      else moneyOut -= e.amount;
      return { ...e, amount: round2(e.amount), balance };
    });
    return {
      openingBalance,
      moneyIn: round2(moneyIn),
      moneyOut: round2(moneyOut),
      closingBalance: balance,
      entries: entries.reverse(), // newest first
    };
  }

  async addAdjustment(data: { type: string; amount: number; note?: string; occurredAt: Date; shopId: number }, createdBy: number) {
    return prisma.cashAdjustment.create({
      data: { type: data.type as any, amount: data.amount, note: data.note || null, occurredAt: data.occurredAt, createdBy, shopId: data.shopId },
    });
  }

  async deleteAdjustment(adjustmentId: number, shopId?: number) {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT adjustment_id FROM cash_adjustments
      WHERE adjustment_id = ${adjustmentId}
      ${shopId ? Prisma.sql`AND (shop_id = ${shopId} OR (shop_id IS NULL AND ${shopId} = 1))` : Prisma.empty}`;
    if (!rows.length) throw notFound('Entry not found');
    return prisma.cashAdjustment.delete({ where: { adjustmentId } });
  }

  // ─── Live dashboard pieces ───────────────────────────────
  /** Products on sale with at most `threshold` pieces: the lowest first, and how many there are in all. */
  async lowStock(threshold: number, limit = 10, shopId?: number) {
    const where = { isActive: true, stockQty: { lte: threshold }, ...(shopId ? { shopId } : {}) };
    const [items, count] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { stockQty: 'asc' }, take: limit, select: { productId: true, sku: true, name: true, stockQty: true } }),
      prisma.product.count({ where }),
    ]);
    return { items, count };
  }

  async pendingApprovals(shopId?: number) {
    const shopWhere = shopId ? { shopId } : {};
    const [stockImports, stockAdjustments, expenses, slips, codToCollect, errorsOpen, pendingShops, planPayments, kycPending, reportsOpen, disputesWaiting] = await Promise.all([
      prisma.stockImport.count({ where: { status: 'pending', ...shopWhere } }),
      prisma.stockAdjustment.count({ where: { status: 'pending', ...shopWhere } }),
      prisma.expense.count({ where: { status: 'pending', ...shopWhere } }),
      prisma.order.count({ where: { status: 'pending_payment', slipStatus: 'pending_review', ...shopWhere } }),
      prisma.order.count({ where: { paymentMethod: 'cod', paidAt: null, status: 'shipped', ...shopWhere } }),
      prisma.errorLog.count({ where: { resolvedAt: null } }),
      prisma.shop.count({ where: { isActive: false, deletedAt: null } }),
      // Shops' package payments waiting for the platform admin.
      prisma.shopSubscription.count({ where: { status: 'pending' } }),
      // Trust & safety: identity checks and product reports (platform), complaints waiting for someone.
      prisma.shopKyc.count({ where: { status: 'pending' } }),
      prisma.productReport.count({ where: { status: 'open' } }),
      // A shop answers its open complaints; the platform decides the escalated ones.
      prisma.orderDispute.count({ where: shopId ? { shopId, status: 'open' } : { status: 'escalated' } }),
    ]);
    return { stockImports, stockAdjustments, expenses, slipsToCheck: slips, codToCollect, errorsOpen, pendingShops, planPayments, kycPending, reportsOpen, disputesWaiting };
  }
}

export default new ReportRepository();
