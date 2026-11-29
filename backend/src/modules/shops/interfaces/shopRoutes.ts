import { Router } from 'express';
import { z } from 'zod';
import { ADMIN, PLATFORM_ADMIN, optionalToken, validate, verifyToken } from '../../../shared/http/routeGuards';
import uploadImage from '../../../interfaces/middlewares/uploadImage';
import shopController from './ShopController';

const shopCreateSchema = z.object({
  name: z.string().trim().min(1).max(150),
  slug: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  commissionRate: z.number().min(0).max(100).optional(),
  ownerUserId: z.number().int().positive().optional(),
});

const shopRegisterSchema = z.object({
  name: z.string().trim().min(1).max(150),
  nameEn: z.string().trim().max(150).optional().nullable(),
  slug: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(150).or(z.literal('')).optional().nullable(),
  logoUrl: z.string().trim().max(255).optional().nullable(),
  coverUrl: z.string().trim().max(255).optional().nullable(),
  province: z.string().trim().max(100).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  village: z.string().trim().max(100).optional().nullable(),
  houseNo: z.string().trim().max(50).optional().nullable(),
  locationUrl: z.string().trim().max(255).optional().nullable(),
  shippingCouriers: z.unknown().optional(),
  openingHours: z.unknown().optional(),
  payoutAccount: z.unknown().optional(),
});

const shopUpdateSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  nameEn: z.string().trim().max(150).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(150).or(z.literal('')).optional().nullable(),
  logoUrl: z.string().trim().max(255).optional().nullable(),
  coverUrl: z.string().trim().max(255).optional().nullable(),
  province: z.string().trim().max(100).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  village: z.string().trim().max(100).optional().nullable(),
  houseNo: z.string().trim().max(50).optional().nullable(),
  locationUrl: z.string().trim().max(255).optional().nullable(),
  shippingCouriers: z.unknown().optional(),
  openingHours: z.unknown().optional(),
  payoutAccount: z.unknown().optional(),
  commissionRate: z.number().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
  taxId: z.string().trim().max(30).optional().nullable(),
  vatRegistered: z.boolean().optional(),
});

const shopMemberAddSchema = z.object({
  username: z.string().trim().min(1).max(50),
  role: z.enum(['owner', 'manager', 'staff', 'pack_team']),
});

const shopRoutes = Router();

shopRoutes.get('/shops', optionalToken, shopController.list);
shopRoutes.get('/shops/my', verifyToken, shopController.mine);
shopRoutes.get('/shops/my/pending', verifyToken, shopController.minePending);
shopRoutes.get('/shops/admin/overview', verifyToken, PLATFORM_ADMIN, shopController.adminOverview);
shopRoutes.get('/shops/:slug', shopController.getBySlug);
shopRoutes.post('/shops/upload', verifyToken, uploadImage('image', 5), shopController.uploadImage);
shopRoutes.post('/shops/register', verifyToken, validate(shopRegisterSchema), shopController.register);
shopRoutes.post('/shops', verifyToken, PLATFORM_ADMIN, validate(shopCreateSchema), shopController.create);
shopRoutes.put('/shops/:id', verifyToken, ADMIN, validate(shopUpdateSchema), shopController.update);
shopRoutes.get('/shops/:id/members', verifyToken, ADMIN, shopController.listMembers);
shopRoutes.post('/shops/:id/members', verifyToken, ADMIN, validate(shopMemberAddSchema), shopController.addMember);
shopRoutes.delete('/shops/:id/members/:userId', verifyToken, ADMIN, shopController.removeMember);

export default shopRoutes;
