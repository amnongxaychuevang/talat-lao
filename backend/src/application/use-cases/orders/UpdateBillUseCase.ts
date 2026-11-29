import { fail, forbidden } from '../../../domain/errors';
import { isSalesDesk } from '../../../domain/roles';
import { unitPriceFor, activePromoPrice } from '../../../domain/pricing';
import { EDITABLE_STATUSES, billTotals, stockDeltas } from '../../../domain/orderRules';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';
import { quoteShipping } from './pricedLines';

export interface BillLineInput {
  itemId?: number;      // existing line; omitted = new line
  productId: number;
  qty: number;
  unitPrice?: number;   // omitted = keep (existing) or customer's price (new)
  status?: string;      // normal | freebie | claim | other
  note?: string;
}

export interface UpdateBillInput {
  items?: BillLineInput[];
  discount?: number;
  shippingCost?: number;
  courier?: string;
  destinationBranch?: string;
  staffNote?: string;
  recipientName?: string;
  contactPhone?: string;
  shippingAddress?: string;
}

/**
 * Staff/admin edit a bill before it goes to the pack team: unit prices, promotion
 * lines (e.g. split 4 pcs into 3 charged + 1 freebie), quantities, discount and notes.
 * Stock follows every quantity change; existing lines keep the cost they were sold at.
 */
class UpdateBillUseCase {
  orderRepository: IOrderRepository; pricingRepository: IPricingRepository; shippingRepository: IShippingRepository;
  constructor(orderRepository: IOrderRepository, pricingRepository: IPricingRepository, shippingRepository: IShippingRepository) {
    this.orderRepository = orderRepository;
    this.pricingRepository = pricingRepository;
    this.shippingRepository = shippingRepository;
  }

  async execute(orderId: number, viewer: { userId: number; role: string }, input: UpdateBillInput) {
    if (!isSalesDesk(viewer.role)) throw forbidden();

    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (!EDITABLE_STATUSES.includes(order.status)) throw fail('This bill can no longer be edited', 409);
      // Goods already came back against these lines: changing them would lose that record.
      if (order.returns?.length) throw fail('Goods were returned on this bill; it can no longer be edited', 409);

      const before = order.items.map((i) => ({ itemId: i.itemId, productId: i.productId, qty: i.qty, unitPrice: Number(i.unitPrice), costPrice: Number(i.costPrice), status: i.status, note: i.note }));
      let lines = before;

      if (input.items) {
        lines = await this.buildLines(order, before, input.items, tx);
        await this.orderRepository.moveStock(stockDeltas(before, lines), tx, { reason: 'order_edit', docNo: order.orderNo });
        await this.orderRepository.replaceItems(orderId, lines, tx);
      }

      const data: any = {};
      let shippingCost = Number(order.shippingCost);
      if (input.courier && input.courier !== order.courier) {
        data.courier = input.courier;
        shippingCost = await quoteShipping(this.shippingRepository, input.courier, lines.reduce((t, l) => t + l.qty, 0), tx, order.paymentMethod === 'cod');
      }
      if (input.shippingCost !== undefined) shippingCost = input.shippingCost;
      if (input.destinationBranch !== undefined) data.destinationBranch = input.destinationBranch.trim() || null;
      if (input.staffNote !== undefined) data.staffNote = input.staffNote.trim() || null;
      if (input.recipientName !== undefined) data.recipientName = input.recipientName.trim();
      if (input.contactPhone !== undefined) data.contactPhone = input.contactPhone.trim();
      if (input.shippingAddress !== undefined) {
        if (!input.shippingAddress.trim()) throw fail('Shipping address is required');
        data.shippingAddress = input.shippingAddress.trim();
      }

      const totals = billTotals(lines, input.discount ?? Number(order.discount), shippingCost);
      return this.orderRepository.update(orderId, { ...data, ...totals }, tx);
    });
  }

  private async buildLines(order: any, before: any[], input: BillLineInput[], tx) {
    if (!input.length) throw fail('Bill must contain at least one item');
    const existing = new Map(before.map((l) => [l.itemId, l]));
    const seen = new Set<number>();
    for (const line of input) {
      if (line.itemId === undefined) continue;
      if (!existing.has(line.itemId)) throw fail('Item does not belong to this bill');
      if (seen.has(line.itemId)) throw fail('An item is listed twice');
      seen.add(line.itemId);
    }

    const productIds = [...new Set(input.map((l) => l.productId))];
    const products: Map<number, any> = await this.orderRepository.productsForSale(productIds, tx);
    // A bill sells only its own shop's goods.
    for (const product of products.values()) {
      if (product.shopId !== order.shopId) throw fail('Some products were not found', 404);
    }
    const tiers = await this.pricingRepository.tierMap(order.customerId, productIds, tx);
    const discountPercent = await this.pricingRepository.discountPercent(order.customerId, tx);

    return input.map((line) => {
      const old = line.itemId !== undefined ? existing.get(line.itemId) : undefined;
      const product = products.get(line.productId);
      const sameProduct = old && old.productId === line.productId;
      return {
        itemId: old?.itemId,
        productId: line.productId,
        qty: line.qty,
        unitPrice: line.unitPrice ?? (sameProduct ? old.unitPrice : unitPriceFor(Number(product.standardPrice), tiers.get(line.productId), line.qty, activePromoPrice(product), discountPercent)),
        costPrice: sameProduct ? old.costPrice : Number(product.costPrice),
        status: line.status ?? old?.status ?? 'normal',
        note: line.note !== undefined ? (line.note.trim() || null) : (old?.note ?? null),
      };
    });
  }
}

export default UpdateBillUseCase;
