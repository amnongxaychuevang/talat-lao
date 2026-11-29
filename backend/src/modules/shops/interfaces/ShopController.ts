import { fail, forbidden, notFound } from '../../../domain/errors';
import { audit, idParam, roleInShop } from '../../../interfaces/controllers/http';
import { saveShopImage } from '../../../infrastructure/storage/FileStorage';
import shopRepo from '../infrastructure/PrismaShopRepository';
import { CreateShopUseCase } from '../application/CreateShopUseCase';
import { startTrialIfNew } from '../../billing/interfaces/BillingController';
import { kycApproved } from '../../trust/interfaces/KycController';
import { shopRatings } from '../../trust/interfaces/ShopReviewController';
import prisma from '../../../infrastructure/database/PrismaClient';

const createShop = new CreateShopUseCase(shopRepo);

export class ShopController {
  async list(req: any, res: any, next: any) {
    try {
      const includeInactive = req.user?.role === 'admin' && req.query.all === '1';
      const shops = await shopRepo.list(includeInactive);
      const ratings = await shopRatings(shops.map((s) => s.shopId));
      res.json({ success: true, data: { shops: shops.map((s) => ({ ...s, rating: ratings.get(s.shopId) ?? { average: null, count: 0 } })) } });
    } catch (error) {
      next(error);
    }
  }

  async mine(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { shops: await shopRepo.listForUser(req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  /** The signed-in user's shops waiting for approval (to send the owner identity check). */
  async minePending(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { shops: await shopRepo.listPendingOwned(req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req: any, res: any, next: any) {
    try {
      const shop = await shopRepo.findBySlug(String(req.params.slug || '').trim());
      if (!shop || !shop.isActive) throw notFound('Shop not found');
      const rating = (await shopRatings([shop.shopId])).get(shop.shopId) ?? { average: null, count: 0 };
      res.json({ success: true, data: { shop: { ...shop, rating } } });
    } catch (error) {
      next(error);
    }
  }

  /** Any signed-in user can open their own shop (Vendor onboarding). */
  async register(req: any, res: any, next: any) {
    try {
      const shop = await createShop.execute({
        ...req.body,
        isActive: false,
        ownerUserId: req.user.userId,
      });
      audit(req, 'create', 'shop', shop.shopId, { name: shop.name, slug: shop.slug, selfRegistered: true });
      res.status(201).json({ success: true, data: { shop } });
    } catch (error) {
      next(error);
    }
  }

  async uploadImage(req: any, res: any, next: any) {
    try {
      const sid = req.user?.shopId || (req.params?.id ? parseInt(req.params.id, 10) : undefined);
      const url = await saveShopImage(req.file.buffer, req.file.mimetype, sid, 'branding');
      res.json({ success: true, data: { url } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const shop = await createShop.execute({
        name: req.body.name,
        slug: req.body.slug,
        phone: req.body.phone,
        commissionRate: req.body.commissionRate,
        ownerUserId: req.body.ownerUserId ?? req.user.userId,
      });
      await startTrialIfNew(shop.shopId);
      audit(req, 'create', 'shop', shop.shopId, { name: shop.name, slug: shop.slug });
      res.status(201).json({ success: true, data: { shop } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      if (!(await shopRepo.findById(shopId))) throw notFound('Shop not found');
      const isPlatformAdmin = req.user.role === 'admin';
      // The role in THIS shop, not in the shop the request happens to work in.
      if (roleInShop(req, shopId) !== 'owner') {
        throw forbidden('Only the shop owner or platform admin can update this shop');
      }
      const { commissionRate, isActive, ...profileFields } = req.body;
      // A shop that never opened needs its owner's identity check approved first (shops already open keep going).
      if (isPlatformAdmin && isActive === true) {
        const current = await shopRepo.findById(shopId);
        if (current && !current.isActive && !current.planEndsAt && !(await kycApproved(shopId))) {
          throw fail('Check the owner identity (KYC) before opening this shop', 409);
        }
      }
      const data = isPlatformAdmin
        ? { ...profileFields, ...(commissionRate !== undefined ? { commissionRate } : {}), ...(isActive !== undefined ? { isActive } : {}) }
        : profileFields;
      let shop = await shopRepo.update(shopId, data);
      // Opening a shop for the first time starts its free trial.
      if (isPlatformAdmin && data.isActive === true && (await startTrialIfNew(shopId))) shop = (await shopRepo.findById(shopId))!;
      audit(req, 'update', 'shop', shopId, data);
      res.json({ success: true, data: { shop } });
    } catch (error) {
      next(error);
    }
  }

  async adminOverview(_req: any, res: any, next: any) {
    try {
      const shops = await shopRepo.listWithStats(true);
      // The owner's identity check, so the platform admin knows which shops may be opened.
      const kyc = await prisma.shopKyc.findMany({ select: { shopId: true, status: true } });
      const kycOf = new Map(kyc.map((k) => [k.shopId, k.status]));
      res.json({ success: true, data: { shops: shops.map((s) => ({ ...s, kycStatus: kycOf.get(s.shopId) ?? null })) } });
    } catch (error) {
      next(error);
    }
  }

  async listMembers(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      if (!roleInShop(req, shopId)) {
        throw forbidden('Not a member of this shop');
      }
      res.json({ success: true, data: { members: await shopRepo.listMembers(shopId) } });
    } catch (error) {
      next(error);
    }
  }

  async addMember(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const myRole = roleInShop(req, shopId);
      if (!myRole || !['owner', 'manager'].includes(myRole)) {
        throw forbidden('Only the shop owner or manager can add members');
      }
      // A manager may add staff, never another owner (that would hand over the shop).
      if (req.body.role === 'owner' && myRole !== 'owner') throw forbidden('Only the shop owner can add an owner');
      const member = await shopRepo.addMemberByUsername(shopId, req.body.username, req.body.role);
      audit(req, 'create', 'shop_member', member.memberId, { shopId, username: member.username, role: member.role });
      res.status(201).json({ success: true, data: { member } });
    } catch (error) {
      next(error);
    }
  }

  async removeMember(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const userId = idParam(req.params.userId);
      if (roleInShop(req, shopId) !== 'owner') {
        throw forbidden('Only the shop owner or platform admin can remove members');
      }
      // An owner cannot remove themselves: the shop would be left without anyone to run it.
      if (req.user.role !== 'admin' && userId === req.user.userId) throw forbidden('You cannot remove yourself from your own shop');
      await shopRepo.removeMember(shopId, userId);
      audit(req, 'delete', 'shop_member', `${shopId}:${userId}`);
      res.json({ success: true, message: 'Member removed' });
    } catch (error) {
      next(error);
    }
  }
}

export default new ShopController();
