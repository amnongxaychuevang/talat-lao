import couponRepository, { toCouponView } from '../../infrastructure/repositories/CouponRepository';
import orderRepository from '../../infrastructure/repositories/OrderRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import CheckCouponUseCase from '../../application/use-cases/orders/CheckCouponUseCase';
import { assertValidCoupon, normalizeCode } from '../../domain/coupons';
import { ROLES } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam } from './http';

const checkCouponUseCase = new CheckCouponUseCase(orderRepository, pricingRepository, couponRepository);

// Admin: the shop's discount codes. Checkout: what a code takes off this cart.
class CouponController {
  async list(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { coupons: (await couponRepository.list()).map(toCouponView) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const data = { ...req.body, code: normalizeCode(req.body.code) };
      assertValidCoupon(data);
      if (await couponRepository.findByCode(data.code)) throw fail('This code is already used by another coupon', 409);
      const coupon = await couponRepository.create(data);
      audit(req, 'create', 'coupon', coupon.couponId, data);
      res.status(201).json({ success: true, data: { coupon: toCouponView(coupon) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const couponId = idParam(req.params.id);
      const before = await couponRepository.findById(couponId);
      if (!before) throw notFound('Coupon not found');
      const data = { ...req.body };
      if (data.code !== undefined) data.code = normalizeCode(data.code);
      // Checked as it will be after the change.
      assertValidCoupon({ ...toCouponView(before), ...data });
      if (data.code && data.code !== before.code && (await couponRepository.findByCode(data.code))) {
        throw fail('This code is already used by another coupon', 409);
      }
      const coupon = await couponRepository.update(couponId, data);
      audit(req, 'update', 'coupon', couponId, { before: toCouponView(before), changes: data });
      res.json({ success: true, data: { coupon: toCouponView(coupon) } });
    } catch (error) {
      next(error);
    }
  }

  // Guests and customers at checkout; the reason (not_found, expired, ...) is for the screen to translate.
  async check(req: any, res: any, next: any) {
    try {
      const customerId = req.user?.role === ROLES.customer ? req.user.userId : null;
      res.json({ success: true, data: await checkCouponUseCase.execute(customerId, req.body.code, req.body.items) });
    } catch (error) {
      next(error);
    }
  }
}

export default new CouponController();
