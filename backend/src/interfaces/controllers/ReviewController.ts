import reviewRepository from '../../infrastructure/repositories/ReviewRepository';
import productRepository from '../../infrastructure/repositories/ProductRepository';
import { mayReview, ratingSummary, reviewerName } from '../../domain/reviews';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, shopIdOf } from './http';

class ReviewController {
  /** Public: the reviews of a product's whole family (all colours/sizes), with the average. */
  async forProduct(req: any, res: any, next: any) {
    try {
      const family = await productRepository.findFamily(idParam(req.params.id));
      if (!family.length) throw notFound('Product not found');
      const ids = family.map((p) => p.productId);
      const [rows, ratings] = await Promise.all([reviewRepository.listForProducts(ids), reviewRepository.ratingsByProduct(ids)]);
      res.json({
        success: true,
        data: {
          summary: ratingSummary([...ratings.values()].flat()),
          reviews: rows.map((r) => ({
            reviewId: r.reviewId, rating: r.rating, comment: r.comment, createdAt: r.createdAt,
            name: reviewerName(r.user.fullName, r.user.username),
            color: r.product.color, colorEn: r.product.colorEn, size: r.product.size,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Customer: stars (and words) for a line of their own delivered bill; again = edit. */
  async save(req: any, res: any, next: any) {
    try {
      const item = await reviewRepository.findItemWithOrder(idParam(req.params.itemId));
      if (!item) throw notFound('Order line not found');
      if (!mayReview(item.order, item, req.user.userId)) throw fail('You can review products from your own delivered orders', 403);
      const review = await reviewRepository.save({
        itemId: item.itemId, productId: item.productId, userId: req.user.userId,
        rating: req.body.rating, comment: req.body.comment?.trim() || null,
      });
      audit(req, 'create', 'review', review.reviewId, { productId: item.productId, rating: review.rating });
      res.json({ success: true, data: { review: { rating: review.rating, comment: review.comment } } });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: all reviews (?hidden=1 / 0). */
  async list(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const hidden = req.query.hidden === '1' ? true : req.query.hidden === '0' ? false : undefined;
      res.json({ success: true, data: await reviewRepository.list({ hidden, shopId: shopIdOf(req), page, limit }) });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: hide a review from the shop (or show it again). */
  async setHidden(req: any, res: any, next: any) {
    try {
      const reviewId = idParam(req.params.id);
      const before = await reviewRepository.findById(reviewId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.product.shopId !== sid)) throw notFound('Review not found');
      const review = await reviewRepository.setHidden(reviewId, !!req.body.isHidden);
      audit(req, 'update', 'review', reviewId, { isHidden: review.isHidden });
      res.json({ success: true, data: { review } });
    } catch (error) {
      next(error);
    }
  }
}

export default new ReviewController();
