import type { ILoyaltyRepository } from '../../../domain/interfaces/ILoyaltyRepository';
import { redeemPoints } from '../../../domain/loyalty';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import { billTotals } from '../../../domain/orderRules';
import { couponDiscount, normalizeCode, CouponRefusal, type CouponContext } from '../../../domain/coupons';
import { formatAddress, AddressParts } from '../../../domain/address';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import type { ICouponRepository } from '../../../domain/interfaces/ICouponRepository';
import { quoteShipping, CartLine, priceLines } from './pricedLines';

export interface CreateOrderInput {
  items: CartLine[];
  courier: string;
  recipientName: string;
  contactPhone: string;
  address?: AddressParts;   // picked from the province/district lists
  shippingAddress?: string; // or an already formatted line
  destinationBranch: string; // courier branch the customer collects at
  paymentMethod?: 'transfer' | 'cod';
  /** Signed-in customers: loyalty points to spend on this bill (capped by the rules). */
  usePoints?: number;
  contactEmail?: string;
  lang?: 'lo' | 'en';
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
  per_customer_used: 'You have already used this coupon',
  first_order_only: 'This coupon is for a first order only',
  no_eligible_items: 'This coupon is for other products',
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
  loyaltyRepository?: ILoyaltyRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository, couponRepository: ICouponRepository, loyaltyRepository?: ILoyaltyRepository) {
    this.loyaltyRepository = loyaltyRepository;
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
    const destinationBranch = (input.destinationBranch || '').trim();
    if (!destinationBranch) throw fail('Destination branch is required');

    const customerId = viewer.userId ?? null;

    return this.orderRepository.transaction(async (tx) => {
      const { priced: lines, merged, byCategory } = await priceLines(input.items, customerId, this, tx);
      const orderNo = this.orderRepository.generateOrderNo();
      await this.orderRepository.moveStock(merged, tx, { reason: 'sale', docNo: orderNo, userId: customerId });
      const pieces = lines.reduce((t, l) => t + l.qty, 0);
      const shipping = await quoteShipping(this.shippingRepository, input.courier, pieces, tx, input.paymentMethod === 'cod');
      const coupon = input.couponCode
        ? await this.applyCoupon(input.couponCode, { subtotal: billTotals(lines, 0, 0).subtotal, byCategory, shipping }, { customerId, phone: input.contactPhone }, tx)
        : null;
      // Points after the coupon: on what is left of the goods.
      const goodsAfterCoupon = billTotals(lines, coupon?.discount ?? 0, 0).subtotal - (coupon?.discount ?? 0);
      const points = customerId && input.usePoints && this.loyaltyRepository
        ? redeemPoints(input.usePoints, await this.loyaltyRepository.balance(customerId, tx), goodsAfterCoupon, await this.loyaltyRepository.rules(tx))
        : { points: 0, discount: 0 };
      const totals = billTotals(lines, (coupon?.discount ?? 0) + points.discount, shipping);
      const orderedProducts = lines.length
        ? await (tx as any).product.findMany({
            where: { productId: { in: lines.map((l) => l.productId) } },
            select: { shopId: true },
          })
        : [];
      const shopIds = new Set(orderedProducts.map((p: any) => p.shopId ?? 1));
      if (shopIds.size > 1) throw fail('Please place separate orders for different shops', 400);
      const shopId = (orderedProducts[0]?.shopId as number | undefined) ?? 1;

      const order = await this.orderRepository.create({
        orderNo,
        shopId,
        customerId,
        channel: 'online',
        pointsUsed: points.points,
        pointsDiscount: points.discount,
        recipientName: input.recipientName.trim(),
        contactPhone: input.contactPhone.trim(),
        contactEmail: input.contactEmail?.trim() || null,
        noticeLang: input.lang ?? 'lo',
        shippingAddress,
        courier: input.courier,
        destinationBranch,
        paymentMethod: input.paymentMethod ?? 'transfer',
        note: input.note?.trim() || null,
        couponId: coupon?.couponId ?? null,
        couponCode: coupon?.code ?? null,
        ...totals,
      }, lines, tx);
      if (points.points > 0) {
        await this.loyaltyRepository!.add({ userId: customerId!, orderId: order.orderId, points: -points.points, reason: 'redeem' }, tx);
      }
      return order;
    });
  }

  // Checked again at the moment of ordering (it may have expired or run out since the preview).
  private async applyCoupon(rawCode: string, bill: CouponContext, buyer: { customerId: number | null; phone: string }, tx: unknown) {
    const code = normalizeCode(rawCode);
    const coupon = await this.couponRepository.findByCode(code, tx);
    const history = coupon ? await this.couponRepository.buyerHistory(coupon.couponId, buyer, tx) : { uses: 0, orders: 0 };
    const result = couponDiscount(coupon, { ...bill, buyerUses: history.uses, buyerHasOrders: history.orders > 0 });
    if ('reason' in result) throw fail(COUPON_REFUSED[result.reason], 409);
    if (!(await this.couponRepository.claimUse(coupon.couponId, tx))) throw fail(COUPON_REFUSED.used_up, 409);
    return { couponId: coupon.couponId as number, code, discount: result.discount };
  }
}

export default CreateOrderUseCase;
