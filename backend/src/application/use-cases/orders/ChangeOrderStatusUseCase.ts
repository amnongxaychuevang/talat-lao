import { fail, forbidden, notFound } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import { ROLES } from '../../../domain/roles';
import { PACK_STATUSES, OrderStatus, canMove, mayMoveTo, refundFor } from '../../../domain/orderRules';
import { returnStock } from './cancelOrder';
import { domainEventBus } from '../../../shared/events/DomainEventBus';
import { ORDER_EVENTS, type OrderStatusChangedEvent } from '../../../modules/orders/domain/OrderEvents';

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

  async execute(orderId: number, viewer: { userId: number; role: string }, input: { status: OrderStatus; trackingNo?: string; refundAmount?: number; refundNote?: string }) {
    const tracking = (input.trackingNo || '').trim();

    let previousStatus: OrderStatus = input.status;
    let updatedOrderNo = '';

    const updated = await this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      previousStatus = order.status;
      updatedOrderNo = order.orderNo;
      if (viewer.role === ROLES.packTeam && !PACK_STATUSES.includes(order.status)) throw notFound('Order not found');

      // Correcting the tracking number of a parcel already sent.
      if (input.status === order.status && order.status === 'shipped') {
        if (!mayMoveTo(viewer.role, 'shipped')) throw forbidden();
        if (!tracking) throw fail('Tracking number is required');
        return this.orderRepository.update(orderId, { trackingNo: tracking }, tx);
      }

      if (!canMove(order.status, input.status, order)) throw fail(`Cannot change status from ${order.status} to ${input.status}`, 409);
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
        case 'cancelled':
          // Returned pieces are already back on the shelf; cancelling would count them twice.
          if (order.returns?.length) throw fail('Goods were returned on this bill; record any further return instead of cancelling', 409);
          await returnStock(this.orderRepository, order, tx);
          data.cancelledAt = now;
          // Money had come in: record what goes back, so the cash book shows it leaving on this day.
          if (order.paidAt) {
            const amount = refundFor(Number(order.totalAmount), input.refundAmount);
            Object.assign(data, { refundAmount: amount, refundedAt: amount > 0 ? now : null, refundNote: input.refundNote?.trim() || null });
          }
          break;
      }
      return this.orderRepository.update(orderId, data, tx);
    });

    if (previousStatus !== input.status) {
      void domainEventBus.publish<OrderStatusChangedEvent>(ORDER_EVENTS.STATUS_CHANGED, {
        orderId,
        orderNo: updatedOrderNo,
        previousStatus,
        newStatus: input.status,
        changedBy: viewer.userId,
        occurredAt: new Date(),
      });
    }

    return updated;
  }
}

export default ChangeOrderStatusUseCase;
