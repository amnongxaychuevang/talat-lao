import { fail } from '../../../domain/errors';
import { round2 } from '../../../domain/money';
import type { IStockAdjustmentRepository } from '../../../domain/interfaces/IStockRepository';

/**
 * The admin's decision on a stock adjustment. Approving moves the shelf count now,
 * valued at today's cost; taking off more than is on the shelf is refused.
 */
class ReviewStockAdjustmentUseCase {
  stockAdjustmentRepository: IStockAdjustmentRepository;
  constructor(stockAdjustmentRepository: IStockAdjustmentRepository) {
    this.stockAdjustmentRepository = stockAdjustmentRepository;
  }

  approve(adjustmentId: number, adminId: number) {
    const repo = this.stockAdjustmentRepository;
    return repo.transaction(async (tx) => {
      if (!(await repo.claimPending(adjustmentId, 'approved', adminId, tx))) throw fail('Stock adjustment is not pending', 409);
      let total = 0;
      const doc = await repo.getById(adjustmentId, tx);
      for (const item of await repo.items(adjustmentId, tx)) {
        if (!(await repo.moveShelf(item.productId, item.qtyChange, tx, { reason: 'adjustment', docNo: doc?.adjustmentNo ?? null, userId: adminId }))) {
          throw fail(`Not enough stock of ${item.sku} to take ${-item.qtyChange} off`, 409);
        }
        total += item.costPrice * item.qtyChange;
        await repo.setItemCost(item.itemId, item.costPrice, tx);
      }
      await repo.setTotalValue(adjustmentId, round2(total), tx);
      return repo.getById(adjustmentId, tx);
    });
  }

  async reject(adjustmentId: number, adminId: number) {
    if (!(await this.stockAdjustmentRepository.claimPending(adjustmentId, 'rejected', adminId))) throw fail('Stock adjustment is not pending', 409);
    return this.stockAdjustmentRepository.getById(adjustmentId);
  }
}

export default ReviewStockAdjustmentUseCase;
