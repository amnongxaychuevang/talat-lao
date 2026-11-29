import { Router } from 'express';
import { z } from 'zod';
import { ADMIN, BACK_OFFICE, PLATFORM_ADMIN, uploadImage, validate, verifyToken } from '../../../shared/http/routeGuards';
import billingController from './BillingController';

const text = (max: number) => z.string().trim().max(max);

const planSchema = z.object({
  name: text(100).min(1, 'Name is required'),
  nameEn: text(100).nullable().optional(),
  months: z.coerce.number().int().min(1).max(36),
  price: z.coerce.number().min(0).max(1_000_000_000),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

const settingsSchema = z.object({
  bankName: text(100).nullable().optional(),
  accountName: text(150).nullable().optional(),
  accountNo: text(50).nullable().optional(),
  instructions: text(2000).nullable().optional(),
  // 0 = no free trial: a new shop must buy a package before it opens.
  trialDays: z.coerce.number().int().min(0).max(3660).optional(),
});

// Sent as multipart (with the slip image), so numbers arrive as text.
const paymentSchema = z.object({
  planId: z.coerce.number().int().positive(),
  note: text(500).optional(),
});

const rejectSchema = z.object({ reason: text(255).min(1, 'Please give a reason') });

const grantSchema = z.object({
  months: z.coerce.number().int().min(1).max(36).optional(),
  days: z.coerce.number().int().min(1).max(3660).optional(),
  note: text(255).optional(),
}).refine((d) => !d.months !== !d.days, { message: 'Give either months or days', path: ['months'] });

const c = billingController;
const billingRoutes = Router();

// The platform's bank account and the packages: every back-office user (a shop owner needs them to pay).
billingRoutes.get('/billing/settings', verifyToken, BACK_OFFICE, c.settings);
billingRoutes.get('/billing/plans', verifyToken, c.plans);

// A shop's own plan, and paying for a package (owner / manager of the shop the request works in).
billingRoutes.get('/billing/my', verifyToken, ADMIN, c.mine);
billingRoutes.post('/billing/my/payments', verifyToken, ADMIN, uploadImage('slip'), validate(paymentSchema), c.submitPayment);
billingRoutes.get('/billing/subscriptions/:id/slip', verifyToken, c.slip);

// Platform admin
billingRoutes.put('/billing/settings', verifyToken, PLATFORM_ADMIN, validate(settingsSchema), c.saveSettings);
billingRoutes.post('/billing/settings/qr', verifyToken, PLATFORM_ADMIN, uploadImage('image'), c.uploadQr);
billingRoutes.delete('/billing/settings/qr', verifyToken, PLATFORM_ADMIN, c.removeQr);
billingRoutes.post('/billing/plans', verifyToken, PLATFORM_ADMIN, validate(planSchema), c.createPlan);
billingRoutes.put('/billing/plans/:id', verifyToken, PLATFORM_ADMIN, validate(planSchema.partial()), c.updatePlan);
billingRoutes.get('/billing/subscriptions', verifyToken, PLATFORM_ADMIN, c.list);
billingRoutes.patch('/billing/subscriptions/:id/approve', verifyToken, PLATFORM_ADMIN, c.approve);
billingRoutes.patch('/billing/subscriptions/:id/reject', verifyToken, PLATFORM_ADMIN, validate(rejectSchema), c.reject);
billingRoutes.post('/billing/shops/:id/grant', verifyToken, PLATFORM_ADMIN, validate(grantSchema), c.grant);

export default billingRoutes;
