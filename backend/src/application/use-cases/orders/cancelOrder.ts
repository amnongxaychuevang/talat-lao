import { fail } from '../../../domain/errors';
import { customerMayCancel, isOverdueUnpaid, qtyByProduct } from '../../../domain/orderRules';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { Tx } from '../../../domain/interfaces/Transaction';

/** Puts every piece of the bill back on the shelf (cancelling gives the stock back). */
export async function returnStock(orderRepository: IOrderRepository, order: { orderNo?: string; items: { productId: number; qty: number }[] }, tx: Tx) {
  const back = new Map([...qtyByProduct(order.items)].map(([id, qty]) => [id, -qty]));
  await orderRepository.moveStock(back, tx, { reason: 'cancel', docNo: order.orderNo ?? null });
}

const cancel = async (orderRepository: IOrderRepository, order: any, tx: Tx) => {
  await returnStock(orderRepository, order, tx);
  return orderRepository.update(order.orderId, { status: 'cancelled', cancelledAt: new Date() }, tx);
};

/** The customer (signed in, or a guest proving it with their phone) cancels a bill they have not paid. */
export class CancelOwnOrderUseCase {
  orderRepository: IOrderRepository;
  constructor(orderRepository: IOrderRepository) {
    this.orderRepository = orderRepository;
  }

  execute(orderId: number) {
    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (!customerMayCancel(order)) throw fail('This order can no longer be cancelled. Please contact the shop.', 409);
      return cancel(this.orderRepository, order, tx);
    });
  }
}

/**
 * Cancels online bills still unpaid after `hours` (see isOverdueUnpaid), one transaction each,
 * checking each again inside it in case a slip arrived meanwhile. Returns the bills it cancelled.
 */
export class CancelUnpaidOrdersUseCase {
  orderRepository: IOrderRepository;
  constructor(orderRepository: IOrderRepository) {
    this.orderRepository = orderRepository;
  }

  async execute(hours: number, now: Date = new Date()) {
    if (!(hours > 0)) return [];
    const cutoff = new Date(now.getTime() - hours * 3_600_000);
    const cancelled: { orderId: number; orderNo: string }[] = [];
    for (const orderId of await this.orderRepository.listUnpaidOnlineBefore(cutoff)) {
      const done = await this.orderRepository.transaction(async (tx) => {
        const order = await this.orderRepository.getById(orderId, tx);
        if (!isOverdueUnpaid(order, hours, now)) return null;
        await cancel(this.orderRepository, order, tx);
        return { orderId, orderNo: order.orderNo as string };
      });
      if (done) cancelled.push(done);
    }
    return cancelled;
  }
}
