import categoryRepository from '../../infrastructure/repositories/CategoryRepository';
import { audit, idParam } from './http';

class CategoryController {
  async list(req: any, res: any, next: any) {
    try {
      // Only staff may ask for hidden categories.
      const includeInactive = req.query.includeInactive === 'true' && ['admin', 'employee'].includes(req.user?.role);
      const categories = await categoryRepository.list(includeInactive);
      res.json({ success: true, data: { categories } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const category = await categoryRepository.create(req.body);
      audit(req, 'create', 'category', category.categoryId, req.body);
      res.status(201).json({ success: true, data: { category } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const category = await categoryRepository.update(idParam(req.params.id), req.body);
      audit(req, 'update', 'category', category.categoryId, req.body);
      res.json({ success: true, data: { category } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const categoryId = idParam(req.params.id);
      await categoryRepository.delete(categoryId);
      audit(req, 'delete', 'category', categoryId);
      res.json({ success: true, message: 'Category deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new CategoryController();
