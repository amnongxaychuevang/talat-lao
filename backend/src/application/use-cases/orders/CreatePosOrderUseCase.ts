import { fail, forbidden, notFound } from '../../../domain/errors';
import { ROLES, isSalesDesk } from '../../../domain/roles';
import { billTotals } from '../../../domain/orderRules';
import { formatAddress, AddressParts } from '../../../domain/address';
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

  async execute(viewer: { userId: number; role: string }, input: CreatePosOrderInput) {
    if (!isSalesDesk(viewer.role)) throw forbidden();

    let customer = null;
    if (input.customerId) {
      customer = await this.userRepository.findById(input.customerId);
      if (!customer || customer.role !== ROLES.customer) throw notFound('Customer not found');
    }

    const courier = input.courier || 'pickup';
    const typed = formatAddress(input.address) || (input.shippingAddress || '').trim();
    const profileAddress = customer ? formatAddress({
      detail: customer.addressDetail, subDistrict: customer.subDistrict,
      district: customer.district, province: customer.province, zipcode: customer.zipcode,
    }) : '';
    const shippingAddress = typed || (courier === 'pickup' ? 'Pick up at shop' : profileAddress);
    if (!shippingAddress) throw fail('Shipping address is required');

    const recipientName = (input.recipientName || customer?.fullName || customer?.username || '').trim();
    const contactPhone = (input.contactPhone || customer?.phone || '').trim();
    if (courier !== 'pickup' && (!recipientName || !contactPhone)) throw fail('Recipient name and phone are required');

    return this.orderRepository.transaction(async (tx) => {
      const lines = await takeAndPrice(input.items, customer?.userId ?? null, this, tx);
      const pieces = lines.reduce((t, l) => t + l.qty, 0);
      const totals = billTotals(lines, input.discount || 0, await quoteShipping(this.shippingRepository, courier, pieces, tx));
      const paidNow = !!input.paid;

      return this.orderRepository.create({
        orderNo: this.orderRepository.generateOrderNo(),
        customerId: customer?.userId ?? null,
        channel: 'staff',
        createdBy: viewer.userId,
        recipientName: recipientName || '-',
        contactPhone: contactPhone || '-',
        shippingAddress,
        courier,
        note: input.note?.trim() || null,
        staffNote: input.staffNote?.trim() || null,
        ...totals,
        ...(paidNow ? { status: 'paid', slipStatus: 'verified', paidAt: new Date() } : {}),
      }, lines, tx);
    });
  }
}

export default CreatePosOrderUseCase;
