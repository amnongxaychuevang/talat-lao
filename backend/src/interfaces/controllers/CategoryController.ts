import categoryRepository from '../../infrastructure/repositories/CategoryRepository';
import { isSalesDesk } from '../../domain/roles';
import { notFound } from '../../domain/errors';
import { audit, idParam, requireShopId, shopIdOf } from './http';

class CategoryController {
  async list(req: any, res: any, next: any) {
    try {
      const staff = isSalesDesk(req.user);
      const includeInactive = req.query.includeInactive === 'true' && staff;
      const shopId = staff ? shopIdOf(req) : (req.query.shopId ? idParam(req.query.shopId) : undefined);
      const categories = await categoryRepository.list(includeInactive, shopId);
      res.json({ success: true, data: { categories } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const category = await categoryRepository.create({ ...req.body, shopId: requireShopId(req) });
      audit(req, 'create', 'category', category.categoryId, req.body);
      res.status(201).json({ success: true, data: { category } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const categoryId = idParam(req.params.id);
      const before = await categoryRepository.findById(categoryId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Category not found');
      const category = await categoryRepository.update(categoryId, req.body);
      audit(req, 'update', 'category', category.categoryId, req.body);
      res.json({ success: true, data: { category } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const categoryId = idParam(req.params.id);
      const before = await categoryRepository.findById(categoryId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Category not found');
      await categoryRepository.delete(categoryId);
      audit(req, 'delete', 'category', categoryId);
      res.json({ success: true, message: 'Category deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new CategoryController();
