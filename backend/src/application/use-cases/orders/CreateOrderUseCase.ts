import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import { billTotals } from '../../../domain/orderRules';
import { formatAddress, AddressParts } from '../../../domain/address';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import { takeAndPrice, quoteShipping, CartLine } from './pricedLines';

export interface CreateOrderInput {
  items: CartLine[];
  courier: string;
  recipientName: string;
  contactPhone: string;
  address?: AddressParts;   // picked from the province/district lists
  shippingAddress?: string; // or an already formatted line
  note?: string;
}

/**
 * Shop checkout for a guest or a logged-in customer. The browser sends only
 * products and quantities: prices (with the customer's step prices) and the
 * shipping fee are always worked out here, so nobody can change them.
 */
class CreateOrderUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; shippingRepository: IShippingRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository) {
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.shippingRepository = shippingRepository;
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
      const totals = billTotals(lines, 0, await quoteShipping(this.shippingRepository, input.courier, pieces, tx));

      return this.orderRepository.create({
        orderNo: this.orderRepository.generateOrderNo(),
        customerId,
        channel: 'online',
        recipientName: input.recipientName.trim(),
        contactPhone: input.contactPhone.trim(),
        shippingAddress,
        courier: input.courier,
        note: input.note?.trim() || null,
        ...totals,
      }, lines, tx);
    });
  }
}

export default CreateOrderUseCase;
