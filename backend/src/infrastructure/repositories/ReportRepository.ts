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

class ReportRepository {
  private async sales(range: DateRange) {
    const [row] = await prisma.$queryRaw<any[]>`
      SELECT COUNT(*) AS orders,
             COALESCE(SUM(o.subtotal), 0) AS subtotal,
             COALESCE(SUM(o.discount), 0) AS discount,
             COALESCE(SUM(o.shipping_cost), 0) AS shipping,
             COALESCE(SUM(o.total_amount), 0) AS received,
             COUNT(DISTINCT o.customer_id) AS buyers
      FROM orders o
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to}`;
    const [cost] = await prisma.$queryRaw<any[]>`
      SELECT COALESCE(SUM(i.cost_price * i.qty), 0) AS cogs
      FROM order_items i JOIN orders o ON o.order_id = i.order_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to}`;
    return {
      orders: Number(row.orders),
      netSales: round2(Number(row.subtotal) - Number(row.discount)), // goods after discount, no shipping
      discount: round2(row.discount),
      shipping: round2(row.shipping),
      received: round2(row.received), // what customers transferred
      buyers: Number(row.buyers),
      cogs: round2(cost.cogs),
    };
  }

  private async approvedExpenses(range: DateRange) {
    const res = await prisma.expense.aggregate({
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to } },
      _sum: { amount: true },
    });
    return round2(res._sum.amount);
  }

  // Approved stock adjustments: what was written off (damaged, lost…) minus pieces found again, at cost.
  private async stockWriteOff(range: DateRange) {
    const res = await prisma.stockAdjustment.aggregate({
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to } },
      _sum: { totalValue: true },
    });
    return round2(-Number(res._sum.totalValue ?? 0));
  }

  async stockValue() {
    const [row] = await prisma.$queryRaw<any[]>`
      SELECT COALESCE(SUM(cost_price * stock_qty), 0) AS value, COALESCE(SUM(stock_qty), 0) AS pieces, COUNT(*) AS skus
      FROM products`;
    return { stockValue: round2(row.value), stockPieces: Number(row.pieces), skuCount: Number(row.skus) };
  }

  async summary(range: DateRange) {
    const [sales, expenses, stockWriteOff, stock, cashBalance, totalCustomers, newCustomers] = await Promise.all([
      this.sales(range),
      this.approvedExpenses(range),
      this.stockWriteOff(range),
      this.stockValue(),
      this.balanceBefore(FAR_FUTURE),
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
      stockWriteOff,
      netProfit: round2(grossProfit - expenses - stockWriteOff),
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
  async daily(range: DateRange) {
    const sales = await prisma.$queryRaw<any[]>`
      SELECT ${PAID_DAY} AS day, COUNT(*) AS orders, COALESCE(SUM(o.subtotal - o.discount), 0) AS netSales
      FROM orders o
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to}
      GROUP BY day`;
    const costs = await prisma.$queryRaw<any[]>`
      SELECT ${PAID_DAY} AS day, COALESCE(SUM(i.cost_price * i.qty), 0) AS cogs
      FROM order_items i JOIN orders o ON o.order_id = i.order_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to}
      GROUP BY day`;

    const salesByDay = new Map(sales.map((s) => [dayKey(s.day), s]));
    const costByDay = new Map(costs.map((c) => [dayKey(c.day), Number(c.cogs)]));
    return dayKeysBetween(range.fromKey, range.toKey).map((key) => {
      const netSales = round2(salesByDay.get(key)?.netSales);
      const cogs = round2(costByDay.get(key));
      return { day: key, orders: Number(salesByDay.get(key)?.orders || 0), netSales, costOfGoods: cogs, grossProfit: round2(netSales - cogs) };
    });
  }

  async topProducts(range: DateRange, limit = 20) {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT p.product_id AS productId, p.sku, p.name,
             SUM(i.qty) AS qty,
             SUM(CASE WHEN i.status IN ('freebie', 'claim') THEN 0 ELSE i.qty * i.unit_price END) AS sales,
             SUM(i.qty * i.cost_price) AS cost
      FROM order_items i
      JOIN orders o ON o.order_id = i.order_id
      JOIN products p ON p.product_id = i.product_id
      WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${range.from} AND ${PAID} < ${range.to}
      GROUP BY p.product_id, p.sku, p.name
      ORDER BY qty DESC
      LIMIT ${limit}`;
    return rows.map((r, i) => ({
      rank: i + 1,
      productId: Number(r.productId),
      sku: r.sku,
      name: r.name,
      qty: Number(r.qty),
      sales: round2(r.sales),
      cost: round2(r.cost),
      profit: round2(Number(r.sales) - Number(r.cost)),
    }));
  }

  async stock({ search = '' }: { search?: string } = {}) {
    const products = await prisma.product.findMany({
      where: search ? { OR: [{ name: { contains: search } }, { sku: { contains: search } }] } : {},
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
      include: { category: { select: { name: true } } },
    });
    const items = products.map((p) => ({
      productId: p.productId,
      sku: p.sku,
      name: p.name,
      category: p.category?.name ?? null,
      stockQty: p.stockQty,
      costPrice: Number(p.costPrice),
      standardPrice: Number(p.standardPrice),
      stockValue: round2(Number(p.costPrice) * p.stockQty),
    }));
    return { ...(await this.stockValue()), items };
  }

  async expensesByCategory(range: DateRange) {
    const rows = await prisma.expense.groupBy({
      by: ['category'],
      where: { status: 'approved', approvedAt: { gte: range.from, lt: range.to } },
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
  private async entries(from: Date, to: Date) {
    const [orders, imports, expenses, adjustments] = await Promise.all([
      prisma.$queryRaw<any[]>`
        SELECT o.order_id AS id, o.order_no AS ref, o.total_amount AS amount, ${PAID} AS date
        FROM orders o
        WHERE o.status IN (${paidStatuses}) AND ${PAID} >= ${from} AND ${PAID} < ${to}`,
      prisma.stockImport.findMany({
        where: { status: 'approved', approvedAt: { gte: from, lt: to } },
        select: { importId: true, importNo: true, totalCost: true, approvedAt: true },
      }),
      prisma.expense.findMany({
        where: { status: 'approved', approvedAt: { gte: from, lt: to } },
        select: { expenseId: true, expenseNo: true, title: true, category: true, amount: true, approvedAt: true },
      }),
      prisma.cashAdjustment.findMany({ where: { occurredAt: { gte: from, lt: to } } }),
    ]);

    return [
      ...orders.map((o) => ({ date: new Date(o.date), type: 'order', refId: Number(o.id), ref: o.ref, label: null, amount: Number(o.amount) })),
      ...imports.map((i) => ({ date: i.approvedAt!, type: 'stock_import', refId: i.importId, ref: i.importNo, label: null, amount: -Number(i.totalCost) })),
      ...expenses.map((e) => ({ date: e.approvedAt!, type: 'expense', refId: e.expenseId, ref: e.expenseNo, label: e.title, category: e.category, amount: -Number(e.amount) })),
      ...adjustments.map((a) => ({
        date: a.occurredAt, type: a.type, refId: a.adjustmentId, ref: null, label: a.note,
        amount: a.type === 'withdraw' ? -Number(a.amount) : Number(a.amount),
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  private async balanceBefore(date: Date) {
    const rows = await this.entries(new Date(0), date);
    return round2(rows.reduce((t, e) => t + e.amount, 0));
  }

  async cashLedger(range: DateRange) {
    const openingBalance = await this.balanceBefore(range.from);
    const rows = await this.entries(range.from, range.to);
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

  addAdjustment(data: { type: string; amount: number; note?: string; occurredAt: Date }, createdBy: number) {
    return prisma.cashAdjustment.create({ data: { ...data, type: data.type as any, note: data.note || null, createdBy } });
  }

  async deleteAdjustment(adjustmentId: number) {
    const exists = await prisma.cashAdjustment.count({ where: { adjustmentId } });
    if (!exists) throw notFound('Entry not found');
    return prisma.cashAdjustment.delete({ where: { adjustmentId } });
  }

  // ─── Live dashboard pieces ───────────────────────────────
  /** Products on sale with at most `threshold` pieces: the lowest first, and how many there are in all. */
  async lowStock(threshold: number, limit = 10) {
    const where = { isActive: true, stockQty: { lte: threshold } };
    const [items, count] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { stockQty: 'asc' }, take: limit, select: { productId: true, sku: true, name: true, stockQty: true } }),
      prisma.product.count({ where }),
    ]);
    return { items, count };
  }

  async pendingApprovals() {
    const [stockImports, stockAdjustments, expenses, slips] = await Promise.all([
      prisma.stockImport.count({ where: { status: 'pending' } }),
      prisma.stockAdjustment.count({ where: { status: 'pending' } }),
      prisma.expense.count({ where: { status: 'pending' } }),
      prisma.order.count({ where: { status: 'pending_payment', slipStatus: 'pending_review' } }),
    ]);
    return { stockImports, stockAdjustments, expenses, slipsToCheck: slips };
  }
}

export default new ReportRepository();
