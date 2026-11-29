import { Router } from 'express';
import { z } from 'zod';
import {
  ADMIN, CUSTOMER, PLATFORM_ADMIN, SALES, guestOrderLimiter, optionalToken, uploadImageFields, uploadOptionalImage, validate, verifyToken,
} from '../../../shared/http/routeGuards';
import { DISPUTE_REASONS } from '../../../domain/disputes';
import kycController from './KycController';
import shopReviewController from './ShopReviewController';
import productReportController from './ProductReportController';
import disputeController from './DisputeController';

const text = (max: number) => z.string().trim().max(max);
const reasonSchema = z.object({ reason: text(255).min(1, 'Please give a reason') });

const kycSchema = z.object({
  docType: z.enum(['id_card', 'passport']),
  docNumber: text(50).min(3, 'Document number is required'),
  fullName: text(150).min(2, 'Full name is required'),
});
const shopReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: text(1000).optional(),
});
const reportSchema = z.object({
  reason: z.enum(['counterfeit', 'illegal', 'prohibited', 'misleading', 'scam', 'other']),
  detail: text(1000).optional(),
  email: z.union([z.string().trim().email('Invalid email').max(255), z.literal('')]).optional(),
});
const resolutionSchema = z.object({ resolution: text(255).optional() });
// Multipart (a photo may come along): plain text fields.
const disputeOpenSchema = z.object({ reason: z.enum(DISPUTE_REASONS), message: text(2000).min(5, 'Tell the shop what went wrong') });
const disputeMessageSchema = z.object({ body: text(2000).optional() });
const disputeNoteSchema = z.object({ note: text(2000).optional() });

const r = Router();

// ─── Shop identity check (KYC) ─────────────────────────────
r.get('/shops/:id/kyc', verifyToken, kycController.get);
r.post('/shops/:id/kyc', verifyToken, uploadImageFields(['front', 'back', 'selfie'], ['front']), validate(kycSchema), kycController.submit);
r.get('/shops/:id/kyc/image/:which', verifyToken, kycController.image);
r.get('/kyc', verifyToken, PLATFORM_ADMIN, kycController.list);
r.patch('/kyc/:id/approve', verifyToken, PLATFORM_ADMIN, kycController.approve);
r.patch('/kyc/:id/reject', verifyToken, PLATFORM_ADMIN, validate(reasonSchema), kycController.reject);

// ─── Shop reviews ──────────────────────────────────────────
r.get('/shops/:id/reviews', shopReviewController.forShop);
r.get('/orders/:id/shop-review', verifyToken, CUSTOMER, shopReviewController.mine);
r.put('/orders/:id/shop-review', verifyToken, CUSTOMER, validate(shopReviewSchema), shopReviewController.save);
r.get('/shop-reviews', verifyToken, ADMIN, shopReviewController.list);
r.patch('/shop-reviews/:id/reply', verifyToken, ADMIN, validate(z.object({ reply: text(1000) })), shopReviewController.reply);
r.patch('/shop-reviews/:id/hidden', verifyToken, PLATFORM_ADMIN, validate(z.object({ isHidden: z.boolean() })), shopReviewController.setHidden);

// ─── Product reports and take-downs ────────────────────────
r.post('/products/:id/report', guestOrderLimiter, optionalToken, validate(reportSchema), productReportController.create);
r.get('/product-reports', verifyToken, PLATFORM_ADMIN, productReportController.list);
r.patch('/product-reports/:id/dismiss', verifyToken, PLATFORM_ADMIN, validate(resolutionSchema), productReportController.dismiss);
r.patch('/product-reports/:id/take-down', verifyToken, PLATFORM_ADMIN, validate(resolutionSchema), productReportController.takeDown);
r.patch('/products/:id/unblock', verifyToken, PLATFORM_ADMIN, productReportController.unblock);

// ─── Order complaints ──────────────────────────────────────
r.post('/orders/:id/disputes', verifyToken, CUSTOMER, uploadOptionalImage('image', 8), validate(disputeOpenSchema), disputeController.open);
r.get('/disputes/my', verifyToken, disputeController.mine);
r.get('/disputes', verifyToken, SALES, disputeController.list);
r.get('/disputes/:id', verifyToken, disputeController.get);
r.post('/disputes/:id/messages', verifyToken, uploadOptionalImage('image', 8), validate(disputeMessageSchema), disputeController.message);
r.post('/disputes/:id/escalate', verifyToken, validate(disputeNoteSchema), disputeController.escalate);
r.post('/disputes/:id/cancel', verifyToken, validate(disputeNoteSchema), disputeController.cancel);
r.post('/disputes/:id/resolve', verifyToken, validate(disputeNoteSchema), disputeController.resolve);
r.get('/disputes/:id/messages/:messageId/image', verifyToken, disputeController.image);

export default r;
