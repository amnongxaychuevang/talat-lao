import { Router } from 'express';
import { ADMIN, PLATFORM_ADMIN, SALES, validate, verifyToken } from '../../../shared/http/routeGuards';
import {
  cashAdjustmentSchema,
  expenseCreateSchema,
  reportRangeQuerySchema,
} from '../../../interfaces/validators/schemas';
import expenseController from '../../../interfaces/controllers/ExpenseController';
import reportController from '../../../interfaces/controllers/ReportController';
import exportController from '../../../interfaces/controllers/ExportController';

const financeRoutes = Router();

// Expenses
financeRoutes.get('/expenses', verifyToken, SALES, expenseController.list);
financeRoutes.get('/expenses/export', verifyToken, ADMIN, exportController.expenses);
financeRoutes.post('/expenses', verifyToken, SALES, validate(expenseCreateSchema), expenseController.create);
financeRoutes.patch('/expenses/:id/approve', verifyToken, ADMIN, expenseController.approve);
financeRoutes.patch('/expenses/:id/reject', verifyToken, ADMIN, expenseController.reject);

// Reports & Cash Ledger
financeRoutes.get('/reports/dashboard', verifyToken, SALES, reportController.dashboard);
financeRoutes.get('/reports/summary/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.summary);
financeRoutes.get('/reports/daily/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.daily);
financeRoutes.get('/reports/top-products/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.topProducts);
financeRoutes.get('/reports/stock/export', verifyToken, ADMIN, exportController.stock);
financeRoutes.get('/reports/expenses/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.expensesByCategory);
financeRoutes.get('/reports/cash/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.cash);
financeRoutes.get('/reports/summary', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.summary);
financeRoutes.get('/reports/daily', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.daily);
financeRoutes.get('/reports/top-products', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.topProducts);
financeRoutes.get('/reports/stock', verifyToken, ADMIN, reportController.stock);
financeRoutes.get('/reports/expenses', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.expenses);
financeRoutes.get('/reports/cash', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.cashLedger);
financeRoutes.post('/reports/cash/adjustments', verifyToken, PLATFORM_ADMIN, validate(cashAdjustmentSchema), reportController.addCashAdjustment);
financeRoutes.delete('/reports/cash/adjustments/:id', verifyToken, PLATFORM_ADMIN, reportController.deleteCashAdjustment);

export default financeRoutes;
