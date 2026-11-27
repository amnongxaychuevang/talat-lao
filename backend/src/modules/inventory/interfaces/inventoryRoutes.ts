import { Router } from 'express';
import { ADMIN, SALES, validate, verifyToken } from '../../../shared/http/routeGuards';
import {
  purchaseOrderSchema,
  purchaseOrderStatusSchema,
  purchaseOrderUpdateSchema,
  stockAdjustmentCreateSchema,
  stockImportCreateSchema,
  stockImportUpdateSchema,
  supplierSchema,
  supplierUpdateSchema,
} from '../../../interfaces/validators/schemas';
import supplierController from '../../../interfaces/controllers/SupplierController';
import purchaseOrderController from '../../../interfaces/controllers/PurchaseOrderController';
import stockImportController from '../../../interfaces/controllers/StockImportController';
import stockAdjustmentController from '../../../interfaces/controllers/StockAdjustmentController';

const inventoryRoutes = Router();

// Suppliers & Purchase Orders
inventoryRoutes.get('/suppliers', verifyToken, SALES, supplierController.list);
inventoryRoutes.post('/suppliers', verifyToken, ADMIN, validate(supplierSchema), supplierController.create);
inventoryRoutes.put('/suppliers/:id', verifyToken, ADMIN, validate(supplierUpdateSchema), supplierController.update);

inventoryRoutes.get('/purchase-orders', verifyToken, SALES, purchaseOrderController.list);
inventoryRoutes.get('/purchase-orders/:id', verifyToken, SALES, purchaseOrderController.get);
inventoryRoutes.post('/purchase-orders', verifyToken, ADMIN, validate(purchaseOrderSchema), purchaseOrderController.create);
inventoryRoutes.put('/purchase-orders/:id', verifyToken, ADMIN, validate(purchaseOrderUpdateSchema), purchaseOrderController.update);
inventoryRoutes.patch('/purchase-orders/:id/status', verifyToken, ADMIN, validate(purchaseOrderStatusSchema), purchaseOrderController.setStatus);
inventoryRoutes.post('/purchase-orders/:id/receive', verifyToken, SALES, purchaseOrderController.receive);

// Stock Imports & Adjustments
inventoryRoutes.get('/stock-imports', verifyToken, SALES, stockImportController.list);
inventoryRoutes.get('/stock-imports/:id', verifyToken, SALES, stockImportController.get);
inventoryRoutes.post('/stock-imports', verifyToken, SALES, validate(stockImportCreateSchema), stockImportController.create);
inventoryRoutes.put('/stock-imports/:id', verifyToken, SALES, validate(stockImportUpdateSchema), stockImportController.update);
inventoryRoutes.patch('/stock-imports/:id/approve', verifyToken, ADMIN, stockImportController.approve);
inventoryRoutes.patch('/stock-imports/:id/reject', verifyToken, ADMIN, stockImportController.reject);

inventoryRoutes.get('/stock-adjustments', verifyToken, SALES, stockAdjustmentController.list);
inventoryRoutes.post('/stock-adjustments', verifyToken, SALES, validate(stockAdjustmentCreateSchema), stockAdjustmentController.create);
inventoryRoutes.patch('/stock-adjustments/:id/approve', verifyToken, ADMIN, stockAdjustmentController.approve);
inventoryRoutes.patch('/stock-adjustments/:id/reject', verifyToken, ADMIN, stockAdjustmentController.reject);

export default inventoryRoutes;
