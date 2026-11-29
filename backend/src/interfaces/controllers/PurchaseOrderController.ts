import stockAdjustmentRepository from '../../infrastructure/repositories/StockAdjustmentRepository';
import purchaseOrderRepository from '../../infrastructure/repositories/PurchaseOrderRepository';
import supplierRepository from '../../infrastructure/repositories/SupplierRepository';
import stockImportRepository from '../../infrastructure/repositories/StockImportRepository';
import SaveStockImportUseCase from '../../application/use-cases/stock/SaveStockImportUseCase';
import { poEditable, poMayMove, poTotal, type PurchaseOrderStatus } from '../../domain/purchaseOrders';
import { effectiveRole, isAdmin } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, requireShopId, shopIdOf } from './http';

const saveImport = new SaveStockImportUseCase(stockImportRepository);

// Cost is admin-only everywhere: the sales desk sees quantities, not prices.
const view = (po: any, role: string) => {
  const admin = isAdmin(role);
  return {
    poId: po.poId, poNo: po.poNo, status: po.status, expectedAt: po.expectedAt, note: po.note,
    supplier: { supplierId: po.supplier.supplierId, name: po.supplier.name, phone: po.supplier.phone, contactName: po.supplier.contactName, address: po.supplier.address },
    sentAt: po.sentAt, receivedAt: po.receivedAt, createdAt: po.createdAt,
    ...(admin ? { totalCost: Number(po.totalCost) } : {}),
    totalQty: po.items.reduce((t: number, i: any) => t + i.qty, 0),
    items: po.items.map((i: any) => ({
      itemId: i.itemId, productId: i.productId, sku: i.product.sku, name: i.product.name, color: i.product.color, size: i.product.size, qty: i.qty,
      ...(admin ? { costPerUnit: Number(i.costPerUnit) } : {}),
    })),
    stockImports: po.stockImports,
  };
};

// A purchase order lists only products of its own shop.
async function requireOwnProducts(shopId: number, items: { productId: number }[]) {
  const ids = [...new Set(items.map((i) => i.productId))];
  if ((await stockAdjustmentRepository.countProducts(ids, shopId)) !== ids.length) throw notFound('Some products were not found');
}

class PurchaseOrderController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 20);
      const role = effectiveRole(req.user) ?? req.user.role;
      const result = await purchaseOrderRepository.list({ search, shopId: shopIdOf(req), status: req.query.status || undefined, supplierId: req.query.supplierId ? Number(req.query.supplierId) : undefined, page, limit });
      res.json({ success: true, data: { ...result, orders: result.orders.map((o) => view(o, role)) } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const po = await purchaseOrderRepository.get(idParam(req.params.id));
      const sid = shopIdOf(req);
      if (!po || (sid && po.shopId !== sid)) throw notFound('Purchase order not found');
      res.json({ success: true, data: { order: view(po, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const supplier = await supplierRepository.find(req.body.supplierId);
      if (!supplier || supplier.shopId !== shopId) throw notFound('Supplier not found');
      const items = req.body.items.map((l: any) => ({ productId: l.productId, qty: l.qty, costPerUnit: l.costPerUnit ?? 0 }));
      await requireOwnProducts(shopId, items);
      const po = await purchaseOrderRepository.create({
        supplierId: supplier.supplierId, shopId, expectedAt: req.body.expectedAt ?? null, note: req.body.note || null,
        createdBy: req.user.userId, totalCost: poTotal(items), items,
      });
      audit(req, 'create', 'purchase_order', po.poId, { poNo: po.poNo, total: poTotal(items) });
      res.status(201).json({ success: true, data: { order: view(po, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const poId = idParam(req.params.id);
      const before = await purchaseOrderRepository.get(poId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Purchase order not found');
      if (!poEditable(before.status as PurchaseOrderStatus)) throw fail('Only a draft purchase order can be changed', 409);
      const items = req.body.items?.map((l: any) => ({ productId: l.productId, qty: l.qty, costPerUnit: l.costPerUnit ?? 0 }));
      if (items) await requireOwnProducts(before.shopId, items);
      if (req.body.supplierId !== undefined) {
        const supplier = await supplierRepository.find(req.body.supplierId);
        if (!supplier || supplier.shopId !== before.shopId) throw notFound('Supplier not found');
      }
      const po = await purchaseOrderRepository.update(poId, {
        supplierId: req.body.supplierId, expectedAt: req.body.expectedAt, note: req.body.note,
        ...(items ? { items, totalCost: poTotal(items) } : {}),
      });
      audit(req, 'update', 'purchase_order', poId, req.body);
      res.json({ success: true, data: { order: view(po, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  /** sent / cancelled. Receiving has its own step (it writes the receiving bill). */
  async setStatus(req: any, res: any, next: any) {
    try {
      const poId = idParam(req.params.id);
      const po = await purchaseOrderRepository.get(poId);
      const sid = shopIdOf(req);
      if (!po || (sid && po.shopId !== sid)) throw notFound('Purchase order not found');
      const to = req.body.status as PurchaseOrderStatus;
      if (!poMayMove(po.status as PurchaseOrderStatus, to) || to === 'received') throw fail('This purchase order cannot move there', 409);
      if (!(await purchaseOrderRepository.moveStatus(poId, po.status as PurchaseOrderStatus, to))) throw fail('Someone changed this purchase order; reload it', 409);
      audit(req, 'status_change', 'purchase_order', poId, { from: po.status, to });
      res.json({ success: true, data: { order: view((await purchaseOrderRepository.get(poId))!, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  /**
   * The goods arrived: a receiving bill is written from the PO (supplier, lines, agreed cost) and
   * waits for the usual approval; the PO is done. Quantities that differ are fixed on that bill.
   */
  async receive(req: any, res: any, next: any) {
    try {
      const poId = idParam(req.params.id);
      const po = await purchaseOrderRepository.get(poId);
      const sid = shopIdOf(req);
      if (!po || (sid && po.shopId !== sid)) throw notFound('Purchase order not found');
      if (!poMayMove(po.status as PurchaseOrderStatus, 'received')) throw fail('This purchase order cannot be received', 409);
      if (!(await purchaseOrderRepository.moveStatus(poId, po.status as PurchaseOrderStatus, 'received'))) throw fail('Someone changed this purchase order; reload it', 409);
      const bill = await saveImport.create({
        lines: po.items.map((i) => ({ productId: i.productId, qty: i.qty, costPerUnit: Number(i.costPerUnit) })),
        note: po.note ? `${po.poNo} · ${po.note}` : po.poNo,
        supplierId: po.supplierId,
        poId,
        shopId: po.shopId,
      }, { userId: req.user.userId, canSetCost: true });
      audit(req, 'status_change', 'purchase_order', poId, { from: po.status, to: 'received', importNo: bill.importNo });
      audit(req, 'create', 'stock_import', bill.importId, { importNo: bill.importNo, poNo: po.poNo });
      res.json({ success: true, data: { order: view((await purchaseOrderRepository.get(poId))!, effectiveRole(req.user) ?? req.user.role), importId: bill.importId, importNo: bill.importNo } });
    } catch (error) {
      next(error);
    }
  }
}

export default new PurchaseOrderController();
