import { Router } from 'express';
import {
  ADMIN,
  CUSTOMER,
  PLATFORM_ADMIN,
  SALES,
  clientErrorLimiter,
  guestOrderLimiter,
  optionalToken,
  uploadImage,
  uploadOptionalImage,
  validate,
  verifyToken,
} from '../../../shared/http/routeGuards';
import {
  bannerSchema,
  chatCustomerMessageSchema,
  chatReadSchema,
  chatSessionSchema,
  chatStaffMessageSchema,
  clientErrorSchema,
  errorResolveSchema,
  infoPageSchema,
  loyaltyAdjustSchema,
  loyaltyRulesSchema,
  paymentSettingSchema,
  reviewHideSchema,
  reviewSchema,
  shopProfileSchema,
  testEmailSchema,
} from '../../../interfaces/validators/schemas';
import reviewController from '../../../interfaces/controllers/ReviewController';
import loyaltyController from '../../../interfaces/controllers/LoyaltyController';
import bannerController from '../../../interfaces/controllers/BannerController';
import infoPageController from '../../../interfaces/controllers/InfoPageController';
import shopProfileController from '../../../interfaces/controllers/ShopProfileController';
import paymentSettingController from '../../../interfaces/controllers/PaymentSettingController';
import reportController from '../../../interfaces/controllers/ReportController';
import errorLogController from '../../../interfaces/controllers/ErrorLogController';
import chatController from '../../../interfaces/controllers/ChatController';

const engagementRoutes = Router();

// Reviews
engagementRoutes.put('/order-items/:itemId/review', verifyToken, validate(reviewSchema), reviewController.save);
engagementRoutes.get('/reviews', verifyToken, ADMIN, reviewController.list);
engagementRoutes.patch('/reviews/:id', verifyToken, ADMIN, validate(reviewHideSchema), reviewController.setHidden);

// Loyalty
engagementRoutes.get('/loyalty/rules', loyaltyController.rules);
engagementRoutes.put('/loyalty/rules', verifyToken, PLATFORM_ADMIN, validate(loyaltyRulesSchema), loyaltyController.saveRules);
engagementRoutes.get('/loyalty/me', verifyToken, CUSTOMER, loyaltyController.mine);
engagementRoutes.get('/loyalty/customers/:id', verifyToken, SALES, loyaltyController.ofCustomer);
engagementRoutes.post('/loyalty/customers/:id/adjust', verifyToken, PLATFORM_ADMIN, validate(loyaltyAdjustSchema), loyaltyController.adjust);

// Banners & Info Pages
engagementRoutes.get('/banners', bannerController.showing);
engagementRoutes.get('/banners/all', verifyToken, PLATFORM_ADMIN, bannerController.list);
engagementRoutes.post('/banners', verifyToken, PLATFORM_ADMIN, uploadImage('image', 10), validate(bannerSchema), bannerController.create);
engagementRoutes.put('/banners/:id', verifyToken, PLATFORM_ADMIN, uploadOptionalImage('image', 10), validate(bannerSchema), bannerController.update);
engagementRoutes.delete('/banners/:id', verifyToken, PLATFORM_ADMIN, bannerController.remove);

engagementRoutes.get('/pages', optionalToken, infoPageController.list);
engagementRoutes.get('/pages/:slug', optionalToken, infoPageController.get);
engagementRoutes.put('/pages/:slug', verifyToken, PLATFORM_ADMIN, validate(infoPageSchema), infoPageController.update);

// Shop & Payment Settings
engagementRoutes.get('/settings/shop', shopProfileController.get);
engagementRoutes.put('/settings/shop', verifyToken, PLATFORM_ADMIN, validate(shopProfileSchema), shopProfileController.update);
engagementRoutes.post('/settings/shop/logo', verifyToken, PLATFORM_ADMIN, uploadImage('image'), shopProfileController.uploadLogo);
engagementRoutes.delete('/settings/shop/logo', verifyToken, PLATFORM_ADMIN, shopProfileController.removeLogo);
engagementRoutes.get('/settings/readiness', verifyToken, PLATFORM_ADMIN, shopProfileController.readiness);
engagementRoutes.post('/settings/shop/test-email', verifyToken, PLATFORM_ADMIN, validate(testEmailSchema), shopProfileController.testEmail);

engagementRoutes.get('/settings/payment', optionalToken, paymentSettingController.get);
engagementRoutes.put('/settings/payment', verifyToken, ADMIN, validate(paymentSettingSchema), paymentSettingController.update);
engagementRoutes.post('/settings/payment/qr', verifyToken, ADMIN, uploadImage('image'), paymentSettingController.uploadQr);
engagementRoutes.delete('/settings/payment/qr', verifyToken, ADMIN, paymentSettingController.removeQr);

// Audit & Error Logs
engagementRoutes.get('/audit-logs', verifyToken, PLATFORM_ADMIN, reportController.auditLogs);
engagementRoutes.get('/error-logs', verifyToken, PLATFORM_ADMIN, errorLogController.list);
engagementRoutes.patch('/error-logs/:id/resolve', verifyToken, PLATFORM_ADMIN, validate(errorResolveSchema), errorLogController.setResolved);
engagementRoutes.post('/client-errors', clientErrorLimiter, optionalToken, validate(clientErrorSchema), errorLogController.reportClient);

// Live Chat
engagementRoutes.post('/chat/session', guestOrderLimiter, optionalToken, validate(chatSessionSchema), chatController.session);
engagementRoutes.post('/chat/upload', guestOrderLimiter, optionalToken, uploadImage('image', 5), chatController.uploadImage);
engagementRoutes.post('/chat/messages', guestOrderLimiter, optionalToken, validate(chatCustomerMessageSchema), chatController.sendCustomerMessage);
engagementRoutes.post('/chat/read', guestOrderLimiter, optionalToken, validate(chatReadSchema), chatController.markCustomerRead);
engagementRoutes.get('/chat/conversations', verifyToken, SALES, chatController.listConversations);
engagementRoutes.get('/chat/conversations/:id', verifyToken, SALES, chatController.getConversation);
engagementRoutes.post('/chat/conversations/:id/messages', verifyToken, SALES, validate(chatStaffMessageSchema), chatController.sendStaffMessage);
engagementRoutes.post('/chat/conversations/:id/read', verifyToken, SALES, chatController.markStaffRead);

export default engagementRoutes;
