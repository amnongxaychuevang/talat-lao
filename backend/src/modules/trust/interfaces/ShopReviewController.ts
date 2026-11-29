import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, forbidden, notFound } from '../../../domain/errors';
import { ratingSummary, reviewerName } from '../../../domain/reviews';
import { audit, idParam, pageParams, roleInShop, shopIdOf } from '../../../interfaces/controllers/http';

// Shop reviews: one per delivered bill, by its buyer (stars + words). The shop may answer in public;
// the platform admin may hide a review that breaks the rules. Hidden reviews leave the average.

const publicView = (r: any) => ({
  reviewId: r.reviewId,
  rating: r.rating,
  comment: r.comment,
  reply: r.reply,
  repliedAt: r.repliedAt,
  createdAt: r.createdAt,
  reviewer: reviewerName(r.customer?.fullName, r.customer?.username),
});

const staffView = (r: any) => ({
  ...publicView(r),
  shopId: r.shopId,
  shopName: r.shop?.name ?? null,
  orderId: r.orderId,
  orderNo: r.order?.orderNo ?? null,
  isHidden: r.isHidden,
});

const include = {
  customer: { select: { fullName: true, username: true } },
  shop: { select: { name: true } },
  order: { select: { orderNo: true } },
} as const;

/** Average stars of each shop (visible reviews only), for shop cards and the shop page. */
export async function shopRatings(shopIds?: number[]) {
  const rows = await prisma.shopReview.groupBy({
    by: ['shopId'],
    where: { isHidden: false, ...(shopIds ? { shopId: { in: shopIds } } : {}) },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.shopId, { average: r._avg.rating === null ? null : Math.round(r._avg.rating * 10) / 10, count: r._count._all }]));
}

class ShopReviewController {
  /** Public: a shop's visible reviews and its stars. */
  async forShop(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const { page, limit } = pageParams(req.query, 10);
      const where = { shopId, isHidden: false };
      const [rows, total, all] = await Promise.all([
        prisma.shopReview.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.shopReview.count({ where }),
        prisma.shopReview.findMany({ where, select: { rating: true } }),
      ]);
      res.json({ success: true, data: { summary: ratingSummary(all.map((r) => r.rating)), reviews: rows.map(publicView), total, page, limit } });
    } catch (error) {
      next(error);
    }
  }

  /** The buyer reviews the shop of one delivered bill (again = edit). */
  async save(req: any, res: any, next: any) {
    try {
      const orderId = idParam(req.params.id);
      const order = await prisma.order.findUnique({ where: { orderId }, select: { orderId: true, shopId: true, customerId: true, status: true } });
      if (!order || order.customerId !== req.user.userId) throw notFound('Order not found');
      if (order.status !== 'shipped') throw fail('You can review the shop once the order has been delivered', 403);
      const data = { rating: req.body.rating, comment: req.body.comment?.trim() || null };
      const review = await prisma.shopReview.upsert({
        where: { orderId },
        update: data,
        create: { ...data, orderId, shopId: order.shopId, customerId: req.user.userId },
        include,
      });
      res.json({ success: true, data: { review: publicView(review) } });
    } catch (error) {
      next(error);
    }
  }

  /** The buyer's own review of this bill's shop (null when none yet). */
  async mine(req: any, res: any, next: any) {
    try {
      const orderId = idParam(req.params.id);
      const review = await prisma.shopReview.findFirst({ where: { orderId, customerId: req.user.userId }, include });
      res.json({ success: true, data: { review: review ? publicView(review) : null } });
    } catch (error) {
      next(error);
    }
  }

  /** Back office: the shop's own reviews (platform admin: every shop), hidden ones included. */
  async list(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const shopId = shopIdOf(req);
      const where: any = { ...(shopId ? { shopId } : {}) };
      if (req.query.unanswered === '1') where.reply = null;
      const [rows, total] = await Promise.all([
        prisma.shopReview.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.shopReview.count({ where }),
      ]);
      res.json({ success: true, data: { reviews: rows.map(staffView), total, page, limit } });
    } catch (error) {
      next(error);
    }
  }

  /** The shop answers in public (owner / manager of that shop). Empty text removes the answer. */
  async reply(req: any, res: any, next: any) {
    try {
      const review = await prisma.shopReview.findUnique({ where: { reviewId: idParam(req.params.id) } });
      if (!review) throw notFound('Review not found');
      const role = roleInShop(req, review.shopId);
      if (!role || !['owner', 'manager'].includes(role)) throw notFound('Review not found');
      const text = String(req.body.reply ?? '').trim();
      const updated = await prisma.shopReview.update({
        where: { reviewId: review.reviewId },
        data: { reply: text || null, repliedAt: text ? new Date() : null },
        include,
      });
      audit(req, 'update', 'shop_review', review.reviewId, { reply: !!text });
      res.json({ success: true, data: { review: staffView(updated) } });
    } catch (error) {
      next(error);
    }
  }

  /** Platform admin: hide or show again a review that breaks the rules. */
  async setHidden(req: any, res: any, next: any) {
    try {
      if (req.user.role !== 'admin') throw forbidden();
      const reviewId = idParam(req.params.id);
      const updated = await prisma.shopReview.update({ where: { reviewId }, data: { isHidden: !!req.body.isHidden }, include }).catch(() => null);
      if (!updated) throw notFound('Review not found');
      audit(req, 'update', 'shop_review', reviewId, { isHidden: !!req.body.isHidden });
      res.json({ success: true, data: { review: staffView(updated) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new ShopReviewController();
