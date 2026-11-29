import type { ILoyaltyRepository } from '../../../domain/interfaces/ILoyaltyRepository';
import { redeemPoints } from '../../../domain/loyalty';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import { billTotals, qtyByProduct } from '../../../domain/orderRules';
import { couponDiscount, normalizeCode, CouponRefusal, type CouponContext } from '../../../domain/coupons';
import { splitByShop, totalsByCategory } from '../../../domain/checkout';
import { shopTakesOrders } from '../../../domain/shopPlans';
import { billDeals } from '../../../domain/deals';
import type { IDealRepository } from '../../../domain/interfaces/IDealRepository';
import { formatAddress, AddressParts } from '../../../domain/address';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import type { ICouponRepository } from '../../../domain/interfaces/ICouponRepository';
import type { Tx } from '../../../domain/interfaces/Transaction';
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
  /** Signed-in customers: loyalty points to spend on this checkout (capped by the rules, per bill). */
  usePoints?: number;
  contactEmail?: string;
  lang?: 'lo' | 'en';
  note?: string;
  couponCode?: string;
}

export const COUPON_REFUSED: Record<CouponRefusal | 'other_shop', string> = {
  not_found: 'This coupon code does not exist',
  inactive: 'This coupon is switched off',
  not_started: 'This coupon cannot be used yet',
  expired: 'This coupon has expired',
  used_up: 'This coupon has been used up',
  below_minimum: 'The order is below the minimum for this coupon',
  per_customer_used: 'You have already used this coupon',
  first_order_only: 'This coupon is for a first order only',
  no_eligible_items: 'This coupon is for other products',
  other_shop: 'This coupon is for another shop',
};

/**
 * Shop checkout for a guest or a logged-in customer. The browser sends only products and
 * quantities: prices (with the customer's step prices) and shipping are always worked out here.
 *
 * A cart from several shops becomes one bill per shop (customers pay each shop directly and each
 * shop ships its own parcel), all in ONE transaction: every bill is placed or none is.
 * - A coupon belongs to one shop and only takes money off that shop's bill.
 * - Loyalty points are spent bill by bill, each bill within the rules' cap.
 * - Each bill pays its own shipping (it is its own parcel).
 * Returns the bills in cart order of their shops.
 */
class CreateOrderUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; shippingRepository: IShippingRepository;
  couponRepository: ICouponRepository;
  loyaltyRepository?: ILoyaltyRepository;
  dealRepository?: IDealRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository, couponRepository: ICouponRepository, loyaltyRepository?: ILoyaltyRepository, dealRepository?: IDealRepository) {
    this.loyaltyRepository = loyaltyRepository;
    this.dealRepository = dealRepository;
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.shippingRepository = shippingRepository;
    this.couponRepository = couponRepository;
  }

  async execute(viewer: { userId?: number; role?: string }, input: CreateOrderInput): Promise<any[]> {
    if (viewer.role && viewer.role !== ROLES.customer) {
      throw fail('Staff accounts create orders from the POS menu', 403);
    }
    if (input.courier === 'pickup') throw fail('Please choose a courier');

    const shippingAddress = formatAddress(input.address) || (input.shippingAddress || '').trim();
    if (!shippingAddress) throw fail('Shipping address is required');
    const destinationBranch = (input.destinationBranch || '').trim();
    if (!destinationBranch) throw fail('Destination branch is required');

    const customerId = viewer.userId ?? null;
    const cod = input.paymentMethod === 'cod';

    return this.orderRepository.transaction(async (tx) => {
      const { priced, shopOf, categoryOf } = await priceLines(input.items, customerId, this, tx);
      const bills = splitByShop(priced, shopOf);

      // Every shop in the cart must be open for sale (approved, inside its trial or package).
      const shops = await this.orderRepository.shopsForSale(bills.map((b) => b.shopId), tx);
      for (const bill of bills) {
        const shop = shops.get(bill.shopId);
        if (!shop || !shopTakesOrders(shop)) throw fail(`${shop?.name ?? 'A shop'} is not taking orders right now`, 409);
      }

      // Shipping per bill first: a free-shipping coupon takes off its own bill's shipping.
      const shippingOf = new Map<number, number>();
      for (const bill of bills) {
        const pieces = bill.lines.reduce((t, l) => t + l.qty, 0);
        shippingOf.set(bill.shopId, await quoteShipping(this.shippingRepository, input.courier, pieces, tx, cod));
      }

      // "Buy X get Y free" deals of each shop, on that shop's bill only.
      const dealsOf = this.dealRepository ? await this.dealRepository.rulesForShops(bills.map((b) => b.shopId), tx) : new Map();

      const coupon = input.couponCode ? await this.applyCoupon(input.couponCode, bills, categoryOf, shippingOf, { customerId, phone: input.contactPhone }, tx) : null;

      // Points: one balance, spent bill by bill (each within the cap), so the total never exceeds it.
      const rules = customerId && input.usePoints && this.loyaltyRepository ? await this.loyaltyRepository.rules(tx) : null;
      let pointsLeft = rules ? Math.min(input.usePoints!, await this.loyaltyRepository!.balance(customerId!, tx)) : 0;

      const orders: any[] = [];
      for (const bill of bills) {
        const orderNo = this.orderRepository.generateOrderNo();
        await this.orderRepository.moveStock(qtyByProduct(bill.lines), tx, { reason: 'sale', docNo: orderNo, userId: customerId });
        const couponOff = coupon && coupon.shopId === bill.shopId ? coupon.discount : 0;
        const deal = billDeals(bill.lines, dealsOf.get(bill.shopId) ?? []);
        const goodsAfterCoupon = billTotals(bill.lines, 0, 0).subtotal - couponOff - deal.discount;
        const points = rules && pointsLeft > 0 ? redeemPoints(pointsLeft, pointsLeft, Math.max(0, goodsAfterCoupon), rules) : { points: 0, discount: 0 };
        pointsLeft -= points.points;
        const totals = billTotals(bill.lines, couponOff + points.discount + deal.discount, shippingOf.get(bill.shopId)!);

        const order = await this.orderRepository.create({
          orderNo,
          shopId: bill.shopId,
          customerId,
          channel: 'online',
          pointsUsed: points.points,
          pointsDiscount: points.discount,
          dealDiscount: deal.discount,
          dealName: deal.applied.map((a) => a.name).join(', ').slice(0, 100) || null,
          recipientName: input.recipientName.trim(),
          contactPhone: input.contactPhone.trim(),
          contactEmail: input.contactEmail?.trim() || null,
          noticeLang: input.lang ?? 'lo',
          shippingAddress,
          courier: input.courier,
          destinationBranch,
          paymentMethod: input.paymentMethod ?? 'transfer',
          note: input.note?.trim() || null,
          couponId: couponOff ? coupon!.couponId : null,
          couponCode: couponOff ? coupon!.code : null,
          ...totals,
        }, bill.lines, tx);
        if (points.points > 0) {
          await this.loyaltyRepository!.add({ userId: customerId!, orderId: order.orderId, points: -points.points, reason: 'redeem' }, tx);
        }
        orders.push(order);
      }
      return orders;
    });
  }

  // Checked again at the moment of ordering (it may have expired or run out since the preview),
  // against the bill of the shop that made the coupon.
  private async applyCoupon(
    rawCode: string,
    bills: { shopId: number; lines: { productId: number; unitPrice: number; qty: number; status: any }[] }[],
    categoryOf: Map<number, number | null>,
    shippingOf: Map<number, number>,
    buyer: { customerId: number | null; phone: string },
    tx: Tx,
  ) {
    const code = normalizeCode(rawCode);
    const coupon = await this.couponRepository.findByCode(code, tx);
    const bill = coupon ? bills.find((b) => b.shopId === coupon.shopId) : undefined;
    if (coupon && !bill) throw fail(COUPON_REFUSED.other_shop, 409);
    const ctx: CouponContext = bill
      ? { subtotal: billTotals(bill.lines, 0, 0).subtotal, byCategory: totalsByCategory(bill.lines, categoryOf), shipping: shippingOf.get(bill.shopId) }
      : { subtotal: 0 };
    const history = coupon ? await this.couponRepository.buyerHistory(coupon.couponId, buyer, tx) : { uses: 0, orders: 0 };
    const result = couponDiscount(coupon, { ...ctx, buyerUses: history.uses, buyerHasOrders: history.orders > 0 });
    if ('reason' in result) throw fail(COUPON_REFUSED[result.reason], 409);
    if (!(await this.couponRepository.claimUse(coupon.couponId, tx))) throw fail(COUPON_REFUSED.used_up, 409);
    return { couponId: coupon.couponId as number, shopId: coupon.shopId as number, code, discount: result.discount };
  }
}

export default CreateOrderUseCase;
