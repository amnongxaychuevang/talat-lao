import { billTotals } from '../../../domain/orderRules';
import { couponDiscount, normalizeCode } from '../../../domain/coupons';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { ICouponRepository } from '../../../domain/interfaces/ICouponRepository';
import { priceLines, CartLine } from './pricedLines';

/**
 * Checkout preview: what this code would take off this cart for this buyer. The goods are
 * priced here (the browser's totals are never trusted); nothing is reserved or counted.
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
      const { priced, byCategory } = await priceLines(items, customerId, this, tx);
      const { subtotal } = billTotals(priced, 0, 0);
      const coupon = await this.couponRepository.findByCode(code, tx);
      const history = coupon ? await this.couponRepository.buyerHistory(coupon.couponId, { customerId, phone }, tx) : { uses: 0, orders: 0 };
      return { code, subtotal, ...couponDiscount(coupon, { subtotal, byCategory, buyerUses: history.uses, buyerHasOrders: history.orders > 0 }) };
    });
  }
}

export default CheckCouponUseCase;
