import { notFound } from '../../../domain/errors';
import { checkAdjustmentLines } from '../../../domain/stockCost';
import type { AdjustmentLine, IStockAdjustmentRepository } from '../../../domain/interfaces/IStockRepository';
import type ReviewStockAdjustmentUseCase from './ReviewStockAdjustmentUseCase';

/**
 * Damaged, lost or miscounted pieces. An employee's adjustment waits for approval;
 * an admin's takes effect at once, or leaves nothing behind if it cannot.
 */
class CreateStockAdjustmentUseCase {
  stockAdjustmentRepository: IStockAdjustmentRepository;
  review: ReviewStockAdjustmentUseCase;
  constructor(stockAdjustmentRepository: IStockAdjustmentRepository, review: ReviewStockAdjustmentUseCase) {
    this.stockAdjustmentRepository = stockAdjustmentRepository;
    this.review = review;
  }

  // An adjustment belongs to one shop and may only count that shop's products.
  async execute(input: { lines: AdjustmentLine[]; reason: string; note?: string; shopId: number }, viewer: { userId: number; isAdmin: boolean }) {
    checkAdjustmentLines(input.lines);
    const ids = input.lines.map((l) => l.productId);
    if ((await this.stockAdjustmentRepository.countProducts(ids, input.shopId)) !== new Set(ids).size) throw notFound('Some products were not found');

    const row = await this.stockAdjustmentRepository.create({ ...input, createdBy: viewer.userId });
    if (!viewer.isAdmin) return { row, applied: false };
    try {
      return { row: await this.review.approve(row.adjustmentId, viewer.userId), applied: true };
    } catch (error) {
      // It could not be applied (e.g. not enough stock): leave nothing half-done behind.
      await this.stockAdjustmentRepository.deletePending(row.adjustmentId);
      throw error;
    }
  }
}

export default CreateStockAdjustmentUseCase;
