import supplierRepository from '../../infrastructure/repositories/SupplierRepository';
import { notFound } from '../../domain/errors';
import { audit, idParam, requireShopId, shopIdOf } from './http';

const view = (s: any) => ({
  supplierId: s.supplierId, name: s.name, contactName: s.contactName, phone: s.phone, email: s.email,
  address: s.address, note: s.note, isActive: s.isActive,
  purchaseOrders: s._count?.purchaseOrders ?? undefined, stockImports: s._count?.stockImports ?? undefined,
});
const clean = (body: any) => Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === 'string' && !v.trim() && k !== 'name' ? null : v]));

class SupplierController {
  async list(req: any, res: any, next: any) {
    try {
      const rows = await supplierRepository.list({ search: String(req.query.search || '').trim(), includeInactive: req.query.all === '1', shopId: shopIdOf(req) });
      res.json({ success: true, data: { suppliers: rows.map(view) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const supplier = await supplierRepository.create({ ...clean(req.body), name: req.body.name, shopId: requireShopId(req) });
      audit(req, 'create', 'supplier', supplier.supplierId, req.body);
      res.status(201).json({ success: true, data: { supplier: view(supplier) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const supplierId = idParam(req.params.id);
      const before = await supplierRepository.find(supplierId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Supplier not found');
      const supplier = await supplierRepository.update(supplierId, clean(req.body));
      audit(req, 'update', 'supplier', supplierId, req.body);
      res.json({ success: true, data: { supplier: view(supplier) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new SupplierController();
