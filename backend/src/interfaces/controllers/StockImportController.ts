import stockImportRepository from '../../infrastructure/repositories/StockImportRepository';
import SaveStockImportUseCase from '../../application/use-cases/stock/SaveStockImportUseCase';
import ReviewStockImportUseCase from '../../application/use-cases/stock/ReviewStockImportUseCase';
import { presentStockImport } from '../../application/presenters/StockPresenter';
import { isAdmin } from '../../domain/roles';
import { audit, idParam, pageParams } from './http';

const saveImportUseCase = new SaveStockImportUseCase(stockImportRepository);
const reviewImportUseCase = new ReviewStockImportUseCase(stockImportRepository);

// Receiving bills. Employees enter products and quantities only; the admin checks
// quantities, sets this round's cost and approves — only then does stock change.
class StockImportController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const result = await stockImportRepository.list({ search, page, limit, status: req.query.status || undefined });
      res.json({ success: true, data: { ...result, imports: result.imports.map((i) => presentStockImport(i, req.user.role)) } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const row = await stockImportRepository.getById(idParam(req.params.id));
      res.json({ success: true, data: { import: presentStockImport(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const admin = isAdmin(req.user.role);
      let row = await saveImportUseCase.create({ lines: req.body.items, note: req.body.note }, { userId: req.user.userId, canSetCost: admin });
      audit(req, 'create', 'stock_import', row.importId, { importNo: row.importNo });
      if (admin && req.body.approveNow) {
        row = await reviewImportUseCase.approve(row.importId, req.user.userId);
        audit(req, 'approve', 'stock_import', row.importId, { totalCost: Number(row.totalCost) });
      }
      res.status(201).json({ success: true, data: { import: presentStockImport(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const importId = idParam(req.params.id);
      const row = await saveImportUseCase.update(importId, { lines: req.body.items, note: req.body.note }, { canSetCost: isAdmin(req.user.role) });
      audit(req, 'update', 'stock_import', importId, req.body);
      res.json({ success: true, data: { import: presentStockImport(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const row = await reviewImportUseCase.approve(idParam(req.params.id), req.user.userId);
      audit(req, 'approve', 'stock_import', row.importId, { totalCost: Number(row.totalCost) });
      res.json({ success: true, data: { import: presentStockImport(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const row = await reviewImportUseCase.reject(idParam(req.params.id), req.user.userId);
      audit(req, 'reject', 'stock_import', row.importId);
      res.json({ success: true, data: { import: presentStockImport(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new StockImportController();
