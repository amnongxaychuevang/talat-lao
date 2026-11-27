import { fail } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import { mayCollectCod } from '../../../domain/orderRules';

/**
 * The courier handed over (or transferred) the cash it collected for a delivered COD parcel.
 * From now on the money counts in the cash book, on this day.
 */
class CollectCodUseCase {
  constructor(private orderRepository: IOrderRepository) {}

  execute(orderId: number) {
    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (!mayCollectCod(order)) throw fail('This bill has no cash on delivery waiting to be received', 409);
      return this.orderRepository.update(orderId, { paidAt: new Date() }, tx);
    });
  }
}

export default CollectCodUseCase;
