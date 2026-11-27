import { forbidden, notFound } from '../../../domain/errors';
import { audit, idParam } from '../../../interfaces/controllers/http';
import { saveShopImage } from '../../../infrastructure/storage/FileStorage';
import shopRepo from '../infrastructure/PrismaShopRepository';
import { CreateShopUseCase } from '../application/CreateShopUseCase';

const createShop = new CreateShopUseCase(shopRepo);

export class ShopController {
  async list(req: any, res: any, next: any) {
    try {
      const includeInactive = req.user?.role === 'admin' && req.query.all === '1';
      res.json({ success: true, data: { shops: await shopRepo.list(includeInactive) } });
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

  async getBySlug(req: any, res: any, next: any) {
    try {
      const shop = await shopRepo.findBySlug(String(req.params.slug || '').trim());
      if (!shop || !shop.isActive) throw notFound('Shop not found');
      res.json({ success: true, data: { shop } });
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
      if (!isPlatformAdmin && !(req.user.shopIds?.includes(shopId) && req.user.shopRole === 'owner')) {
        throw forbidden('Only the shop owner or platform admin can update this shop');
      }
      const { commissionRate, isActive, ...profileFields } = req.body;
      const data = isPlatformAdmin
        ? { ...profileFields, ...(commissionRate !== undefined ? { commissionRate } : {}), ...(isActive !== undefined ? { isActive } : {}) }
        : profileFields;
      const shop = await shopRepo.update(shopId, data);
      audit(req, 'update', 'shop', shopId, data);
      res.json({ success: true, data: { shop } });
    } catch (error) {
      next(error);
    }
  }

  async adminOverview(_req: any, res: any, next: any) {
    try {
      const shops = await shopRepo.listWithStats(true);
      res.json({ success: true, data: { shops } });
    } catch (error) {
      next(error);
    }
  }

  async listMembers(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      if (req.user.role !== 'admin' && !req.user.shopIds?.includes(shopId)) {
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
      if (req.user.role !== 'admin' && !(req.user.shopIds?.includes(shopId) && ['owner', 'manager'].includes(req.user.shopRole))) {
        throw forbidden('Only the shop owner or manager can add members');
      }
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
      if (req.user.role !== 'admin' && !(req.user.shopIds?.includes(shopId) && req.user.shopRole === 'owner')) {
        throw forbidden('Only the shop owner or platform admin can remove members');
      }
      await shopRepo.removeMember(shopId, userId);
      audit(req, 'delete', 'shop_member', `${shopId}:${userId}`);
      res.json({ success: true, message: 'Member removed' });
    } catch (error) {
      next(error);
    }
  }
}

export default new ShopController();
