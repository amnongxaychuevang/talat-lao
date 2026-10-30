import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import { billTotals } from '../../../domain/orderRules';
import { couponDiscount, normalizeCode, CouponRefusal } from '../../../domain/coupons';
import { formatAddress, AddressParts } from '../../../domain/address';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import type { ICouponRepository } from '../../../domain/interfaces/ICouponRepository';
import { takeAndPrice, quoteShipping, CartLine } from './pricedLines';

export interface CreateOrderInput {
  items: CartLine[];
  courier: string;
  recipientName: string;
  contactPhone: string;
  address?: AddressParts;   // picked from the province/district lists
  shippingAddress?: string; // or an already formatted line
  note?: string;
  couponCode?: string;
}

const COUPON_REFUSED: Record<CouponRefusal, string> = {
  not_found: 'This coupon code does not exist',
  inactive: 'This coupon is switched off',
  not_started: 'This coupon cannot be used yet',
  expired: 'This coupon has expired',
  used_up: 'This coupon has been used up',
  below_minimum: 'The order is below the minimum for this coupon',
};

/**
 * Shop checkout for a guest or a logged-in customer. The browser sends only
 * products and quantities: prices (with the customer's step prices) and the
 * shipping fee are always worked out here, so nobody can change them. A coupon code is
 * checked again here and its use counted in the same transaction as the order.
 */
class CreateOrderUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; shippingRepository: IShippingRepository;
  couponRepository: ICouponRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository, couponRepository: ICouponRepository) {
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.shippingRepository = shippingRepository;
    this.couponRepository = couponRepository;
  }

  async execute(viewer: { userId?: number; role?: string }, input: CreateOrderInput) {
    if (viewer.role && viewer.role !== ROLES.customer) {
      throw fail('Staff accounts create orders from the POS menu', 403);
    }
    if (input.courier === 'pickup') throw fail('Please choose a courier');

    const shippingAddress = formatAddress(input.address) || (input.shippingAddress || '').trim();
    if (!shippingAddress) throw fail('Shipping address is required');

    const customerId = viewer.userId ?? null;

    return this.orderRepository.transaction(async (tx) => {
      const lines = await takeAndPrice(input.items, customerId, this, tx);
      const pieces = lines.reduce((t, l) => t + l.qty, 0);
      const coupon = input.couponCode ? await this.applyCoupon(input.couponCode, billTotals(lines, 0, 0).subtotal, tx) : null;
      const totals = billTotals(lines, coupon?.discount ?? 0, await quoteShipping(this.shippingRepository, input.courier, pieces, tx));

      return this.orderRepository.create({
        orderNo: this.orderRepository.generateOrderNo(),
        customerId,
        channel: 'online',
        recipientName: input.recipientName.trim(),
        contactPhone: input.contactPhone.trim(),
        shippingAddress,
        courier: input.courier,
        note: input.note?.trim() || null,
        couponId: coupon?.couponId ?? null,
        couponCode: coupon?.code ?? null,
        ...totals,
      }, lines, tx);
    });
  }

  // Checked again at the moment of ordering (it may have expired or run out since the preview).
  private async applyCoupon(rawCode: string, subtotal: number, tx: unknown) {
    const code = normalizeCode(rawCode);
    const coupon = await this.couponRepository.findByCode(code, tx);
    const result = couponDiscount(coupon, subtotal);
    if ('reason' in result) throw fail(COUPON_REFUSED[result.reason], 409);
    if (!(await this.couponRepository.claimUse(coupon.couponId, tx))) throw fail(COUPON_REFUSED.used_up, 409);
    return { couponId: coupon.couponId as number, code, discount: result.discount };
  }
}

export default CreateOrderUseCase;
