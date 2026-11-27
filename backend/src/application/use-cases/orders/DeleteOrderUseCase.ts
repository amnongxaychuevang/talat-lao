import { forbidden } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import { isAdmin } from '../../../domain/roles';
import { qtyByProduct } from '../../../domain/orderRules';

// Admin only. Stock comes back unless the goods already left or the order was cancelled.
class DeleteOrderUseCase {
  orderRepository: IOrderRepository;
  constructor(orderRepository: IOrderRepository) {
    this.orderRepository = orderRepository;
  }

  async execute(orderId: number, viewer: { role: string }) {
    if (!isAdmin(viewer.role)) throw forbidden('Only administrators can delete orders');
    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (order.status !== 'cancelled' && order.status !== 'shipped') {
        const back = new Map([...qtyByProduct(order.items)].map(([id, qty]) => [id, -qty]));
        await this.orderRepository.moveStock(back, tx, { reason: 'order_delete', docNo: order.orderNo });
      }
      await this.orderRepository.delete(orderId, tx);
      return order;
    });
  }
}

export default DeleteOrderUseCase;
