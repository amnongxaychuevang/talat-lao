import { Router } from 'express';
import { z } from 'zod';
import { ADMIN, SALES, guestOrderLimiter, optionalToken, validate, verifyToken } from '../../../shared/http/routeGuards';
import dealController from './DealController';
import liveController from './LiveController';

const text = (max: number) => z.string().trim().max(max);
const when = z.union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/), z.literal(''), z.null()]).optional();

const dealSchema = z.object({
  name: text(100).min(1, 'Name is required'),
  nameEn: text(100).nullable().optional(),
  buyQty: z.coerce.number().int().min(1).max(100),
  freeQty: z.coerce.number().int().min(1).max(100),
  startsAt: when,
  endsAt: when,
  isActive: z.boolean().optional(),
  productIds: z.array(z.coerce.number().int().positive()).min(1).max(200),
});

const cartSchema = z.object({ items: z.array(z.object({ productId: z.coerce.number().int().positive(), qty: z.coerce.number().int().min(1).max(10000) })).min(1).max(200) });

const liveItem = z.object({
  productId: z.coerce.number().int().positive(),
  code: text(20).min(1),
  livePrice: z.union([z.coerce.number().min(0), z.literal(''), z.null()]).optional(),
});
const liveSchema = z.object({
  title: text(150).min(1, 'Title is required'),
  startsAt: z.string().min(10),
  liveUrl: z.union([z.string().trim().url().max(255), z.literal(''), z.null()]).optional(),
  note: text(2000).nullable().optional(),
  items: z.array(liveItem).max(200).optional(),
});

const r = Router();

// "Buy X get Y free" deals: the shop's admin sets them up; checkout previews the money off.
r.get('/deals', verifyToken, SALES, dealController.list);
r.post('/deals', verifyToken, ADMIN, validate(dealSchema), dealController.create);
r.put('/deals/:id', verifyToken, ADMIN, validate(dealSchema.partial()), dealController.update);
r.post('/deals/quote', guestOrderLimiter, optionalToken, validate(cartSchema), dealController.quote);

// Facebook Lives and their line-up; the CF dashboard.
r.get('/lives', verifyToken, SALES, liveController.list);
r.get('/lives/:id', verifyToken, SALES, liveController.get);
r.post('/lives', verifyToken, ADMIN, validate(liveSchema), liveController.create);
r.put('/lives/:id', verifyToken, ADMIN, validate(liveSchema.partial()), liveController.update);
r.patch('/lives/:id/status', verifyToken, ADMIN, validate(z.object({ status: z.enum(['live', 'ended']) })), liveController.setStatus);
r.get('/shops/:id/lives', liveController.upcoming);
r.get('/reports/facebook-cf', verifyToken, ADMIN, liveController.cfReport);

export default r;
