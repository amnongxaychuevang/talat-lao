import { fail, forbidden, notFound } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import { ROLES } from '../../../domain/roles';
import { PACK_STATUSES, OrderStatus, canMove, mayMoveTo, qtyByProduct } from '../../../domain/orderRules';

/**
 * Moves a bill through pending_payment → paid → confirmed → packed → shipped.
 * Only admin confirms (sends to the pack team); pack team packs and ships;
 * cancelling puts every piece back in stock.
 */
class ChangeOrderStatusUseCase {
  orderRepository: IOrderRepository;
  constructor(orderRepository: IOrderRepository) {
    this.orderRepository = orderRepository;
  }

  async execute(orderId: number, viewer: { userId: number; role: string }, input: { status: OrderStatus; trackingNo?: string }) {
    const tracking = (input.trackingNo || '').trim();

    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (viewer.role === ROLES.packTeam && !PACK_STATUSES.includes(order.status)) throw notFound('Order not found');

      // Correcting the tracking number of a parcel already sent.
      if (input.status === order.status && order.status === 'shipped') {
        if (!mayMoveTo(viewer.role, 'shipped')) throw forbidden();
        if (!tracking) throw fail('Tracking number is required');
        return this.orderRepository.update(orderId, { trackingNo: tracking }, tx);
      }

      if (!canMove(order.status, input.status)) throw fail(`Cannot change status from ${order.status} to ${input.status}`, 409);
      if (!mayMoveTo(viewer.role, input.status)) throw forbidden();

      const now = new Date();
      const data: any = { status: input.status };
      switch (input.status) {
        case 'paid':
          // Checked by hand: transfer slip the system could not read, or cash at the counter.
          Object.assign(data, { slipStatus: 'verified', paidAt: order.paidAt ?? now });
          break;
        case 'pending_payment':
          // Payment turned out to be wrong; customer has to pay again.
          Object.assign(data, { slipStatus: order.slipUrl ? 'rejected' : 'none', paidAt: null, paymentRef: null });
          break;
        case 'confirmed':
          Object.assign(data, { confirmedAt: now, confirmedBy: viewer.userId });
          break;
        case 'packed':
          data.packedAt = now;
          break;
        case 'shipped':
          if (!tracking && order.courier !== 'pickup') throw fail('Tracking number is required');
          Object.assign(data, { shippedAt: now, trackingNo: tracking || order.trackingNo });
          break;
        case 'cancelled': {
          const back = new Map([...qtyByProduct(order.items)].map(([id, qty]) => [id, -qty]));
          await this.orderRepository.moveStock(back, tx);
          data.cancelledAt = now;
          break;
        }
      }
      return this.orderRepository.update(orderId, data, tx);
    });
  }
}

export default ChangeOrderStatusUseCase;
