import { Router } from 'express';
import prisma from '../database/PrismaClient';
import rateLimit from 'express-rate-limit';
const router = Router();

// Controllers
import authController from '../../interfaces/controllers/AuthController';
import addressController from '../../interfaces/controllers/AddressController';
import categoryController from '../../interfaces/controllers/CategoryController';
import productController from '../../interfaces/controllers/ProductController';
import pricingController from '../../interfaces/controllers/PricingController';
import orderController from '../../interfaces/controllers/OrderController';
import stockImportController from '../../interfaces/controllers/StockImportController';
import expenseController from '../../interfaces/controllers/ExpenseController';
import customerController from '../../interfaces/controllers/CustomerController';
import staffController from '../../interfaces/controllers/StaffController';
import reportController from '../../interfaces/controllers/ReportController';
import stockAdjustmentController from '../../interfaces/controllers/StockAdjustmentController';
import exportController from '../../interfaces/controllers/ExportController';
import paymentSettingController from '../../interfaces/controllers/PaymentSettingController';
import couponController from '../../interfaces/controllers/CouponController';

// Middlewares
import AuthMiddleware from '../../interfaces/middlewares/AuthMiddleware';
import validate from '../../interfaces/middlewares/validate';
import uploadImage from '../../interfaces/middlewares/uploadImage';

// Validators
import {
  loginSchema, refreshTokenSchema, logoutSchema, registerSchema, profileUpdateSchema, changePasswordSchema,
  staffCreateSchema, staffUpdateSchema, accountStatusSchema,
  customerUpdateSchema, customerPriceSchema,
  categoryCreateSchema, categoryUpdateSchema, productCreateSchema, productUpdateSchema, shippingRateUpdateSchema,
  orderCreateSchema, posOrderCreateSchema, billUpdateSchema, orderStatusSchema, trackQuerySchema, slipRejectSchema,
  stockImportCreateSchema, stockImportUpdateSchema, stockAdjustmentCreateSchema,
  expenseCreateSchema, cashAdjustmentSchema, reportRangeQuerySchema, paymentSettingSchema,
  couponCreateSchema, couponUpdateSchema, couponCheckSchema,
} from '../../interfaces/validators/schemas';

const { verifyToken, optionalToken, requireRole } = AuthMiddleware;
const ADMIN = requireRole(['admin']);
const SALES = requireRole(['admin', 'employee']);
const BACK_OFFICE = requireRole(['admin', 'employee', 'pack_team']);

// Tighter limits where guessing or flooding would hurt.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later' },
});
const guestOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later' },
});

// For the container health check and uptime monitors: the API answers and the database too.
router.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: 'ok' } });
  } catch {
    res.status(503).json({ success: false, message: 'Database unavailable' });
  }
});

// ─── 1. Auth ─────────────────────────────────────────────
router.post('/auth/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/auth/register', loginLimiter, validate(registerSchema), authController.register);
router.post('/auth/refresh', validate(refreshTokenSchema), authController.refresh);
router.post('/auth/logout', verifyToken, validate(logoutSchema), authController.logout);
router.get('/auth/me', verifyToken, authController.me);
router.put('/auth/me', verifyToken, validate(profileUpdateSchema), authController.updateMe);
router.post('/auth/change-password', verifyToken, validate(changePasswordSchema), authController.changePassword);

// ─── 2. Lao address lists (public) ──────────────────────
router.get('/provinces', addressController.provinces);

// ─── 3. Catalogue (shop is public) ───────────────────────
router.get('/categories', optionalToken, categoryController.list);
router.post('/categories', verifyToken, SALES, validate(categoryCreateSchema), categoryController.create);
router.put('/categories/:id', verifyToken, SALES, validate(categoryUpdateSchema), categoryController.update);
router.delete('/categories/:id', verifyToken, ADMIN, categoryController.remove);

router.get('/products', optionalToken, productController.list);
router.get('/products/groups', optionalToken, productController.groups);
router.get('/products/best-sellers', optionalToken, productController.bestSellers);
router.get('/products/stock-summary', verifyToken, ADMIN, productController.stockSummary);
router.get('/products/:id', optionalToken, productController.get);
router.get('/products/:id/family', optionalToken, productController.family);
router.post('/products/:id/images', verifyToken, ADMIN, uploadImage('image'), productController.addImage);
router.delete('/products/:id/images/:imageId', verifyToken, ADMIN, productController.removeImage);
router.post('/products', verifyToken, SALES, validate(productCreateSchema), productController.create);
router.put('/products/:id', verifyToken, SALES, validate(productUpdateSchema), productController.update);
router.post('/products/:id/image', verifyToken, ADMIN, uploadImage('image'), productController.uploadImage);
router.delete('/products/:id', verifyToken, ADMIN, productController.remove);

// ─── 4. Pricing & shipping ───────────────────────────────
router.get('/shipping-rates', optionalToken, pricingController.shippingRates);
router.get('/shipping-rates/quote', pricingController.shippingQuote);
router.put('/shipping-rates/:courier', verifyToken, ADMIN, validate(shippingRateUpdateSchema), pricingController.updateShippingRate);

router.get('/customers/:customerId/prices', verifyToken, SALES, pricingController.customerPrices);
router.put('/customers/:customerId/prices/:productId', verifyToken, SALES, validate(customerPriceSchema), pricingController.setCustomerPrice);

router.get('/settings/payment', paymentSettingController.get);
router.put('/settings/payment', verifyToken, ADMIN, validate(paymentSettingSchema), paymentSettingController.update);
router.post('/settings/payment/qr', verifyToken, ADMIN, uploadImage('image'), paymentSettingController.uploadQr);
router.delete('/settings/payment/qr', verifyToken, ADMIN, paymentSettingController.removeQr);

// ─── 5. Orders ───────────────────────────────────────────
// Guest checkout, tracking and slip upload by order number + phone.
router.post('/orders', guestOrderLimiter, optionalToken, validate(orderCreateSchema), orderController.create);
router.get('/orders/track', guestOrderLimiter, validate(trackQuerySchema, 'query'), orderController.track);
router.post('/orders/track/slip', guestOrderLimiter, uploadImage('slip'), validate(trackQuerySchema), orderController.uploadGuestSlip);
router.post('/orders/track/cancel', guestOrderLimiter, validate(trackQuerySchema), orderController.cancelGuest);

router.get('/orders/my', verifyToken, orderController.myOrders);
router.post('/orders/pos', verifyToken, SALES, validate(posOrderCreateSchema), orderController.createPos);
router.get('/orders', verifyToken, BACK_OFFICE, orderController.list);
router.get('/orders/export', verifyToken, ADMIN, exportController.orders);
router.get('/orders/activity', verifyToken, BACK_OFFICE, orderController.activity);
router.get('/orders/status-counts', verifyToken, BACK_OFFICE, orderController.countByStatus);
router.get('/orders/:id', verifyToken, orderController.get);
router.put('/orders/:id', verifyToken, SALES, validate(billUpdateSchema), orderController.updateBill);
router.patch('/orders/:id/status', verifyToken, BACK_OFFICE, validate(orderStatusSchema), orderController.changeStatus);
router.delete('/orders/:id', verifyToken, ADMIN, orderController.remove);
router.post('/orders/:id/slip', verifyToken, uploadImage('slip'), orderController.uploadSlip);
router.post('/orders/:id/cancel', verifyToken, orderController.cancelOwn);
router.get('/orders/:id/slip', verifyToken, orderController.slipImage);
router.post('/orders/:id/slip/reject', verifyToken, SALES, validate(slipRejectSchema), orderController.rejectSlip);

// ─── 5b. Coupons ─────────────────────────────────────────
router.post('/coupons/check', guestOrderLimiter, optionalToken, validate(couponCheckSchema), couponController.check);
router.get('/coupons', verifyToken, ADMIN, couponController.list);
router.post('/coupons', verifyToken, ADMIN, validate(couponCreateSchema), couponController.create);
router.put('/coupons/:id', verifyToken, ADMIN, validate(couponUpdateSchema), couponController.update);

// ─── 6. Stock in ─────────────────────────────────────────
router.get('/stock-imports', verifyToken, SALES, stockImportController.list);
router.get('/stock-imports/:id', verifyToken, SALES, stockImportController.get);
router.post('/stock-imports', verifyToken, SALES, validate(stockImportCreateSchema), stockImportController.create);
router.put('/stock-imports/:id', verifyToken, SALES, validate(stockImportUpdateSchema), stockImportController.update);
router.patch('/stock-imports/:id/approve', verifyToken, ADMIN, stockImportController.approve);
router.patch('/stock-imports/:id/reject', verifyToken, ADMIN, stockImportController.reject);

router.get('/stock-adjustments', verifyToken, SALES, stockAdjustmentController.list);
router.post('/stock-adjustments', verifyToken, SALES, validate(stockAdjustmentCreateSchema), stockAdjustmentController.create);
router.patch('/stock-adjustments/:id/approve', verifyToken, ADMIN, stockAdjustmentController.approve);
router.patch('/stock-adjustments/:id/reject', verifyToken, ADMIN, stockAdjustmentController.reject);

// ─── 7. Expenses ─────────────────────────────────────────
router.get('/expenses', verifyToken, SALES, expenseController.list);
router.get('/expenses/export', verifyToken, ADMIN, exportController.expenses);
router.post('/expenses', verifyToken, SALES, validate(expenseCreateSchema), expenseController.create);
router.patch('/expenses/:id/approve', verifyToken, ADMIN, expenseController.approve);
router.patch('/expenses/:id/reject', verifyToken, ADMIN, expenseController.reject);

// ─── 8. Customers ────────────────────────────────────────
router.get('/customers', verifyToken, SALES, customerController.list);
router.get('/customers/export', verifyToken, ADMIN, exportController.customers);
router.get('/customers/:id', verifyToken, SALES, customerController.get);
router.put('/customers/:id', verifyToken, SALES, validate(customerUpdateSchema), customerController.update);
router.patch('/customers/:id/status', verifyToken, SALES, validate(accountStatusSchema), customerController.setStatus);
router.delete('/customers/:id', verifyToken, ADMIN, customerController.remove);

// ─── 9. Staff accounts (admin) ───────────────────────────
router.get('/staff', verifyToken, ADMIN, staffController.list);
router.post('/staff', verifyToken, ADMIN, validate(staffCreateSchema), staffController.create);
router.put('/staff/:id', verifyToken, ADMIN, validate(staffUpdateSchema), staffController.update);
// Any account, staff or customer
router.patch('/users/:id/status', verifyToken, ADMIN, validate(accountStatusSchema), staffController.setStatus);

// ─── 10. Reports ─────────────────────────────────────────
router.get('/reports/dashboard', verifyToken, SALES, reportController.dashboard);
router.get('/reports/summary/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.summary);
router.get('/reports/daily/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.daily);
router.get('/reports/top-products/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.topProducts);
router.get('/reports/stock/export', verifyToken, ADMIN, exportController.stock);
router.get('/reports/expenses/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.expensesByCategory);
router.get('/reports/cash/export', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), exportController.cash);
router.get('/reports/summary', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.summary);
router.get('/reports/daily', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.daily);
router.get('/reports/top-products', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.topProducts);
router.get('/reports/stock', verifyToken, ADMIN, reportController.stock);
router.get('/reports/expenses', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.expenses);
router.get('/reports/cash', verifyToken, ADMIN, validate(reportRangeQuerySchema, 'query'), reportController.cashLedger);
router.post('/reports/cash/adjustments', verifyToken, ADMIN, validate(cashAdjustmentSchema), reportController.addCashAdjustment);
router.delete('/reports/cash/adjustments/:id', verifyToken, ADMIN, reportController.deleteCashAdjustment);
router.get('/audit-logs', verifyToken, ADMIN, reportController.auditLogs);

export default router;
