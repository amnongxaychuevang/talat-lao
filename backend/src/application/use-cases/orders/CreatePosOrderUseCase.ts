import { fail, forbidden, notFound } from '../../../domain/errors';
import { ROLES, isSalesDesk } from '../../../domain/roles';
import { billTotals } from '../../../domain/orderRules';
import { formatAddress, profileAddress as savedAddress, AddressParts } from '../../../domain/address';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import type { IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { takeAndPrice, quoteShipping, CartLine } from './pricedLines';

export interface CreatePosOrderInput {
  customerId?: number;       // picking a customer applies their step prices
  items: CartLine[];
  courier?: string;          // default: pick up at the shop
  recipientName?: string;
  contactPhone?: string;
  address?: AddressParts;
  shippingAddress?: string;
  destinationBranch?: string; // courier branch the customer collects at (none for pickup)
  paymentMethod?: 'transfer' | 'cod'; // cod: the courier collects; not for pick-up or bills paid at the counter
  discount?: number;
  note?: string;
  staffNote?: string;
  paid?: boolean;            // paid at the counter, no slip needed
}

// Staff/admin key in an order for a walk-in or LINE customer.
class CreatePosOrderUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; shippingRepository: IShippingRepository; userRepository: IUserRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository, userRepository: IUserRepository) {
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.shippingRepository = shippingRepository;
    this.userRepository = userRepository;
  }

  async execute(viewer: { userId: number; role: string; shopId?: number; shopRole?: string }, input: CreatePosOrderInput) {
    if (!isSalesDesk(viewer)) throw forbidden();
    // A POS bill belongs to the shop the desk works in, and sells only that shop's goods.
    const shopId = viewer.shopId;
    if (!shopId) throw fail('Choose a shop first');

    let customer = null;
    if (input.customerId) {
      customer = await this.userRepository.findById(input.customerId);
      if (!customer || customer.role !== ROLES.customer) throw notFound('Customer not found');
    }

    const courier = input.courier || 'pickup';
    const cod = input.paymentMethod === 'cod';
    if (cod && (courier === 'pickup' || input.paid)) throw fail('Cash on delivery needs a courier and an unpaid bill');
    const typed = formatAddress(input.address) || (input.shippingAddress || '').trim();
    const profileAddress = customer ? formatAddress(savedAddress(customer)) : '';
    const shippingAddress = typed || (courier === 'pickup' ? 'Pick up at shop' : profileAddress);
    if (!shippingAddress) throw fail('Shipping address is required');

    const recipientName = (input.recipientName || customer?.fullName || customer?.username || '').trim();
    const contactPhone = (input.contactPhone || customer?.phone || '').trim();
    if (courier !== 'pickup' && (!recipientName || !contactPhone)) throw fail('Recipient name and phone are required');

    return this.orderRepository.transaction(async (tx) => {
      const orderNo = this.orderRepository.generateOrderNo();
      const lines = await takeAndPrice(input.items, customer?.userId ?? null, this, tx, { reason: 'sale', docNo: orderNo, userId: viewer.userId }, { onlyShopId: shopId });
      const pieces = lines.reduce((t, l) => t + l.qty, 0);
      const totals = billTotals(lines, input.discount || 0, await quoteShipping(this.shippingRepository, courier, pieces, tx, cod));
      const paidNow = !!input.paid;

      return this.orderRepository.create({
        orderNo,
        shopId,
        customerId: customer?.userId ?? null,
        channel: 'staff',
        createdBy: viewer.userId,
        recipientName: recipientName || '-',
        contactPhone: contactPhone || '-',
        contactEmail: customer?.email ?? null,
        shippingAddress,
        courier,
        destinationBranch: courier === 'pickup' ? null : (input.destinationBranch?.trim() || null),
        paymentMethod: cod ? 'cod' : 'transfer',
        note: input.note?.trim() || null,
        staffNote: input.staffNote?.trim() || null,
        ...totals,
        ...(paidNow ? { status: 'paid', slipStatus: 'verified', paidAt: new Date() } : {}),
      }, lines, tx);
    });
  }
}

export default CreatePosOrderUseCase;
