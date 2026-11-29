import { billTotals } from '../../../domain/orderRules';
import { couponDiscount, normalizeCode } from '../../../domain/coupons';
import { splitByShop, totalsByCategory } from '../../../domain/checkout';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { ICouponRepository } from '../../../domain/interfaces/ICouponRepository';
import { priceLines, CartLine } from './pricedLines';

/**
 * Checkout preview: what this code would take off this cart for this buyer. The goods are
 * priced here (the browser's totals are never trusted); nothing is reserved or counted.
 * The whole cart may be sent: a coupon counts only the goods of the shop that made it
 * (`shopId` in the answer says which shop's bill it lands on).
 */
class CheckCouponUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; couponRepository: ICouponRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, couponRepository: ICouponRepository) {
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.couponRepository = couponRepository;
  }

  /** `phone`: a guest's number, for per-buyer and first-order limits (a customer is known by account). */
  async execute(customerId: number | null, rawCode: string, items: CartLine[], phone?: string | null) {
    const code = normalizeCode(rawCode);
    return this.orderRepository.transaction(async (tx) => {
      const { priced, shopOf, categoryOf } = await priceLines(items, customerId, this, tx);
      const coupon = await this.couponRepository.findByCode(code, tx);
      const bill = coupon ? splitByShop(priced, shopOf).find((b) => b.shopId === coupon.shopId) : undefined;
      if (coupon && !bill) return { code, subtotal: 0, ok: false as const, reason: 'other_shop' as const };
      const lines = bill?.lines ?? priced;
      const { subtotal } = billTotals(lines, 0, 0);
      const history = coupon ? await this.couponRepository.buyerHistory(coupon.couponId, { customerId, phone }, tx) : { uses: 0, orders: 0 };
      const result = couponDiscount(coupon, { subtotal, byCategory: totalsByCategory(lines, categoryOf), buyerUses: history.uses, buyerHasOrders: history.orders > 0 });
      return { code, subtotal, shopId: coupon?.shopId ?? null, ...result };
    });
  }
}

export default CheckCouponUseCase;
