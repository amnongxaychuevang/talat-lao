import { fail, notFound } from '../../../domain/errors';
import { round2 } from '../../../domain/money';
import { importLineCost } from '../../../domain/stockCost';
import type { IStockImportRepository, ImportLine } from '../../../domain/interfaces/IStockRepository';

export interface ImportLineInput {
  productId: number;
  qty: number;
  costPerUnit?: number; // admin only
}

/**
 * Writes a receiving bill. Employees give products and quantities only; the cost
 * comes from the product (or what the line had) unless an admin types one.
 */
class SaveStockImportUseCase {
  stockImportRepository: IStockImportRepository;
  constructor(stockImportRepository: IStockImportRepository) {
    this.stockImportRepository = stockImportRepository;
  }

  async create(input: { lines: ImportLineInput[]; note?: string }, viewer: { userId: number; canSetCost: boolean }) {
    const items = await this.priceLines(input.lines, viewer.canSetCost);
    return this.stockImportRepository.create({ items, note: input.note, createdBy: viewer.userId, totalCost: totalOf(items) });
  }

  async update(importId: number, input: { lines?: ImportLineInput[]; note?: string }, viewer: { canSetCost: boolean }) {
    const current = await this.stockImportRepository.getById(importId);
    if (current.status !== 'pending') throw fail('Only pending imports can be edited', 409);
    if (!input.lines) return this.stockImportRepository.update(importId, { note: input.note });

    const previousCost = new Map<number, number>(current.items.map((i: any) => [i.productId, Number(i.costPerUnit)]));
    const items = await this.priceLines(input.lines, viewer.canSetCost, previousCost);
    return this.stockImportRepository.update(importId, { items, note: input.note, totalCost: totalOf(items) });
  }

  private async priceLines(lines: ImportLineInput[], canSetCost: boolean, previousCost = new Map<number, number>()): Promise<ImportLine[]> {
    const productCost = await this.stockImportRepository.productCosts(lines.map((l) => l.productId));
    return lines.map((line) => {
      if (!productCost.has(line.productId)) throw notFound(`Product ${line.productId} not found`);
      const costPerUnit = importLineCost(line.costPerUnit, canSetCost, previousCost.get(line.productId), productCost.get(line.productId)!);
      return { productId: line.productId, qty: line.qty, costPerUnit };
    });
  }
}

const totalOf = (items: ImportLine[]) => round2(items.reduce((t, i) => t + i.costPerUnit * i.qty, 0));

export default SaveStockImportUseCase;
