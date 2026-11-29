import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, notFound } from '../../../domain/errors';
import { audit, idParam, pageParams } from '../../../interfaces/controllers/http';

// Reporting a product (fake brand, illegal, against the rules, misleading, scam). Anyone may report,
// guests with an e-mail. The platform admin dismisses the report or takes the product down: it is
// hidden at once and the shop cannot put it back on sale (only the platform can lift the block).

const view = (r: any) => ({
  reportId: r.reportId,
  productId: r.productId,
  productName: r.product?.name ?? null,
  productSku: r.product?.sku ?? null,
  productImage: r.product?.imageUrl ?? null,
  productBlocked: !!r.product?.blockedAt,
  shopId: r.shopId,
  shopName: r.shop?.name ?? null,
  reason: r.reason,
  detail: r.detail,
  reporter: r.reporter ? (r.reporter.fullName || r.reporter.username) : null,
  email: r.email,
  status: r.status,
  resolution: r.resolution,
  createdAt: r.createdAt,
  resolvedAt: r.resolvedAt,
});

const include = {
  product: { select: { name: true, sku: true, imageUrl: true, blockedAt: true } },
  shop: { select: { name: true } },
  reporter: { select: { fullName: true, username: true } },
} as const;

class ProductReportController {
  async create(req: any, res: any, next: any) {
    try {
      const product = await prisma.product.findUnique({ where: { productId: idParam(req.params.id) }, select: { productId: true, shopId: true } });
      if (!product) throw notFound('Product not found');
      const reporterId = req.user?.userId ?? null;
      const email = req.body.email?.trim() || null;
      if (!reporterId && !email) throw fail('Please give an e-mail address so we can follow up');
      // One open report per person (account, else address) and product: repeats add nothing.
      const already = await prisma.productReport.count({
        where: { productId: product.productId, status: 'open', ...(reporterId ? { reporterId } : { ipAddress: req.ip }) },
      });
      if (already) throw fail('You already reported this product; we are looking into it', 409);
      const report = await prisma.productReport.create({
        data: {
          productId: product.productId, shopId: product.shopId, reporterId, email,
          reason: req.body.reason, detail: req.body.detail?.trim() || null, ipAddress: req.ip?.slice(0, 45) ?? null,
        },
      });
      res.status(201).json({ success: true, data: { reportId: report.reportId } });
    } catch (error) {
      next(error);
    }
  }

  // ─── Platform admin ──────────────────────────────────────
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 20);
      const status = ['open', 'dismissed', 'actioned'].includes(req.query.status) ? req.query.status : undefined;
      const where: any = { ...(status ? { status } : {}) };
      if (search) where.OR = [{ product: { name: { contains: search } } }, { product: { sku: { contains: search } } }, { shop: { name: { contains: search } } }];
      const [rows, total, open] = await Promise.all([
        prisma.productReport.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.productReport.count({ where }),
        prisma.productReport.count({ where: { status: 'open' } }),
      ]);
      res.json({ success: true, data: { reports: rows.map(view), total, page, limit, open } });
    } catch (error) {
      next(error);
    }
  }

  async dismiss(req: any, res: any, next: any) {
    try {
      const reportId = idParam(req.params.id);
      const done = await prisma.productReport.updateMany({
        where: { reportId, status: 'open' },
        data: { status: 'dismissed', resolution: req.body.resolution?.trim() || null, resolvedBy: req.user.userId, resolvedAt: new Date() },
      });
      if (!done.count) throw fail('This report was already decided', 409);
      audit(req, 'reject', 'product_report', reportId, { resolution: req.body.resolution });
      res.json({ success: true, data: { report: view(await prisma.productReport.findUnique({ where: { reportId }, include })) } });
    } catch (error) {
      next(error);
    }
  }

  /** Upholds the report: the product is taken down, and every open report on it is closed with this one. */
  async takeDown(req: any, res: any, next: any) {
    try {
      const reportId = idParam(req.params.id);
      const report = await prisma.productReport.findUnique({ where: { reportId } });
      if (!report) throw notFound('Report not found');
      const reason = String(req.body.resolution ?? '').trim();
      if (!reason) throw fail('Please give the reason the shop will see');
      const now = new Date();
      await prisma.$transaction([
        prisma.product.update({ where: { productId: report.productId }, data: { isActive: false, blockedAt: now, blockedReason: reason.slice(0, 255) } }),
        prisma.productReport.updateMany({
          where: { productId: report.productId, status: 'open' },
          data: { status: 'actioned', resolution: reason.slice(0, 255), resolvedBy: req.user.userId, resolvedAt: now },
        }),
      ]);
      audit(req, 'update', 'product', report.productId, { takenDown: reason, reportId });
      res.json({ success: true, data: { report: view(await prisma.productReport.findUnique({ where: { reportId }, include })) } });
    } catch (error) {
      next(error);
    }
  }

  /** Lifts a take-down (e.g. the shop proved the goods are genuine). The shop puts it back on sale itself. */
  async unblock(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const done = await prisma.product.updateMany({ where: { productId, blockedAt: { not: null } }, data: { blockedAt: null, blockedReason: null } });
      if (!done.count) throw fail('This product is not taken down', 409);
      audit(req, 'update', 'product', productId, { takeDownLifted: true });
      res.json({ success: true, message: 'Take-down lifted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProductReportController();
