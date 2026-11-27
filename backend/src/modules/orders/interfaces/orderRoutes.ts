import { Router } from 'express';
import {
  ADMIN,
  BACK_OFFICE,
  SALES,
  guestOrderLimiter,
  optionalToken,
  uploadImage,
  validate,
  verifyToken,
} from '../../../shared/http/routeGuards';
import {
  billUpdateSchema,
  couponCheckSchema,
  couponCreateSchema,
  couponUpdateSchema,
  orderCreateSchema,
  orderReturnSchema,
  orderStatusSchema,
  posOrderCreateSchema,
  pushSubscribeSchema,
  pushUnsubscribeSchema,
  slipRejectSchema,
  trackDeliveryUpdateSchema,
  trackQuerySchema,
} from '../../../interfaces/validators/schemas';
import orderController from '../../../interfaces/controllers/OrderController';
import exportController from '../../../interfaces/controllers/ExportController';
import couponController from '../../../interfaces/controllers/CouponController';
import liveController from '../../../interfaces/controllers/LiveController';

const orderRoutes = Router();

// Guest checkout, tracking & slip upload
orderRoutes.post('/orders', guestOrderLimiter, optionalToken, validate(orderCreateSchema), orderController.create);
orderRoutes.get('/orders/track', guestOrderLimiter, validate(trackQuerySchema, 'query'), orderController.track);
orderRoutes.put('/orders/track/delivery', guestOrderLimiter, validate(trackDeliveryUpdateSchema), orderController.updateGuestDelivery);
orderRoutes.post('/orders/track/slip', guestOrderLimiter, uploadImage('slip'), validate(trackQuerySchema), orderController.uploadGuestSlip);
orderRoutes.post('/orders/track/cancel', guestOrderLimiter, validate(trackQuerySchema), orderController.cancelGuest);

// Live updates & Web Push
orderRoutes.get('/live', verifyToken, liveController.stream);
orderRoutes.get('/live/track', guestOrderLimiter, validate(trackQuerySchema, 'query'), liveController.trackStream);
orderRoutes.get('/push/key', liveController.pushKey);
orderRoutes.post('/push/subscribe', guestOrderLimiter, optionalToken, validate(pushSubscribeSchema), liveController.subscribe);
orderRoutes.post('/push/unsubscribe', guestOrderLimiter, validate(pushUnsubscribeSchema), liveController.unsubscribe);

// Customer & Back-Office Orders
orderRoutes.get('/orders/my', verifyToken, orderController.myOrders);
orderRoutes.post('/orders/pos', verifyToken, SALES, validate(posOrderCreateSchema), orderController.createPos);
orderRoutes.get('/orders', verifyToken, BACK_OFFICE, orderController.list);
orderRoutes.get('/orders/export', verifyToken, ADMIN, exportController.orders);
orderRoutes.get('/orders/activity', verifyToken, BACK_OFFICE, orderController.activity);
orderRoutes.get('/orders/status-counts', verifyToken, BACK_OFFICE, orderController.countByStatus);
orderRoutes.get('/orders/:id', verifyToken, orderController.get);
orderRoutes.put('/orders/:id', verifyToken, SALES, validate(billUpdateSchema), orderController.updateBill);
orderRoutes.patch('/orders/:id/status', verifyToken, BACK_OFFICE, validate(orderStatusSchema), orderController.changeStatus);
orderRoutes.post('/orders/:id/returns', verifyToken, ADMIN, validate(orderReturnSchema), orderController.createReturn);
orderRoutes.post('/orders/:id/cod-collected', verifyToken, ADMIN, orderController.collectCod);
orderRoutes.delete('/orders/:id', verifyToken, ADMIN, orderController.remove);
orderRoutes.post('/orders/:id/slip', verifyToken, uploadImage('slip'), orderController.uploadSlip);
orderRoutes.post('/orders/:id/cancel', verifyToken, orderController.cancelOwn);
orderRoutes.get('/orders/:id/slip', verifyToken, orderController.slipImage);
orderRoutes.post('/orders/:id/slip/reject', verifyToken, SALES, validate(slipRejectSchema), orderController.rejectSlip);

// Coupons
orderRoutes.post('/coupons/check', guestOrderLimiter, optionalToken, validate(couponCheckSchema), couponController.check);
orderRoutes.get('/coupons', verifyToken, ADMIN, couponController.list);
orderRoutes.post('/coupons', verifyToken, ADMIN, validate(couponCreateSchema), couponController.create);
orderRoutes.put('/coupons/:id', verifyToken, ADMIN, validate(couponUpdateSchema), couponController.update);

export default orderRoutes;
