import { fail } from '../../../domain/errors';
import { weightedAverageCost } from '../../../domain/stockCost';
import type { IStockImportRepository } from '../../../domain/interfaces/IStockRepository';

/**
 * The admin's decision on a receiving bill. Approving puts the pieces on the shelf and
 * makes each product's cost the weighted average of shelf stock and this round.
 */
class ReviewStockImportUseCase {
  stockImportRepository: IStockImportRepository;
  constructor(stockImportRepository: IStockImportRepository) {
    this.stockImportRepository = stockImportRepository;
  }

  approve(importId: number, adminId: number) {
    const repo = this.stockImportRepository;
    return repo.transaction(async (tx) => {
      if (!(await repo.claimPending(importId, 'approved', adminId, tx))) throw fail('Stock import is not pending', 409);
      const doc = await repo.getById(importId, tx);
      for (const item of await repo.items(importId, tx)) {
        // Read per line: the same product may appear twice on one bill.
        const shelf = await repo.shelf(item.productId, tx);
        await repo.receive(item.productId, item.qty, weightedAverageCost(shelf.stockQty, shelf.costPrice, item.qty, item.costPerUnit), tx, { reason: 'import', docNo: doc?.importNo ?? null, userId: adminId });
      }
      return repo.getById(importId, tx);
    });
  }

  async reject(importId: number, adminId: number) {
    if (!(await this.stockImportRepository.claimPending(importId, 'rejected', adminId))) throw fail('Stock import is not pending', 409);
    return this.stockImportRepository.getById(importId);
  }
}

export default ReviewStockImportUseCase;
