import { fail, notFound } from '../../../domain/errors';
import { round2 } from '../../../domain/money';
import { importLineCost } from '../../../domain/stockCost';
import { importLineExpiry } from '../../../domain/expiry';
import type { IStockImportRepository, ImportLine } from '../../../domain/interfaces/IStockRepository';

export interface ImportLineInput {
  productId: number;
  qty: number;
  costPerUnit?: number; // admin only
  // Products that track expiry: the date (YYYY-MM-DD) is required, the lot optional.
  lotNo?: string | null;
  expiryDate?: string | null;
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

  // A receiving bill belongs to one shop and may only list that shop's products.
  async create(input: { lines: ImportLineInput[]; note?: string; supplierId?: number | null; poId?: number | null; shopId: number }, viewer: { userId: number; canSetCost: boolean }) {
    const items = await this.priceLines(input.lines, viewer.canSetCost, input.shopId);
    return this.stockImportRepository.create({ items, note: input.note, createdBy: viewer.userId, totalCost: totalOf(items), supplierId: input.supplierId, poId: input.poId, shopId: input.shopId });
  }

  async update(importId: number, input: { lines?: ImportLineInput[]; note?: string; supplierId?: number | null }, viewer: { canSetCost: boolean }) {
    const current = await this.stockImportRepository.getById(importId);
    if (current.status !== 'pending') throw fail('Only pending imports can be edited', 409);
    if (!input.lines) return this.stockImportRepository.update(importId, { note: input.note, supplierId: input.supplierId });

    const previousCost = new Map<number, number>(current.items.map((i: any) => [i.productId, Number(i.costPerUnit)]));
    const items = await this.priceLines(input.lines, viewer.canSetCost, current.shopId, previousCost);
    return this.stockImportRepository.update(importId, { items, note: input.note, totalCost: totalOf(items), supplierId: input.supplierId });
  }

  private async priceLines(lines: ImportLineInput[], canSetCost: boolean, shopId: number, previousCost = new Map<number, number>()): Promise<ImportLine[]> {
    const ids = lines.map((l) => l.productId);
    const [productCost, tracked] = await Promise.all([
      // Only this shop's products: another shop's product answers "not found".
      this.stockImportRepository.productCosts(ids, shopId),
      this.stockImportRepository.trackingExpiry(ids),
    ]);
    return lines.map((line) => {
      if (!productCost.has(line.productId)) throw notFound(`Product ${line.productId} not found`);
      const costPerUnit = importLineCost(line.costPerUnit, canSetCost, previousCost.get(line.productId), productCost.get(line.productId)!);
      return { productId: line.productId, qty: line.qty, costPerUnit, ...importLineExpiry(line, tracked.has(line.productId)) };
    });
  }
}

const totalOf = (items: ImportLine[]) => round2(items.reduce((t, i) => t + i.costPerUnit * i.qty, 0));

export default SaveStockImportUseCase;
