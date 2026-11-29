import { fail, notFound } from '../../../domain/errors';
import { assertValidDeal, billDeals, dealRunning } from '../../../domain/deals';
import { splitByShop } from '../../../domain/checkout';
import { ROLES } from '../../../domain/roles';
import { audit, idParam, requireShopId, shopIdOf } from '../../../interfaces/controllers/http';
import orderRepository from '../../../infrastructure/repositories/OrderRepository';
import pricingRepository from '../../../infrastructure/repositories/PricingRepository';
import { priceLines } from '../../../application/use-cases/orders/pricedLines';
import dealRepository, { type DealInput } from '../infrastructure/PrismaDealRepository';

const view = (d: any) => ({
  dealId: d.dealId,
  shopId: d.shopId,
  name: d.name,
  nameEn: d.nameEn,
  buyQty: d.buyQty,
  freeQty: d.freeQty,
  startsAt: d.startsAt,
  endsAt: d.endsAt,
  isActive: d.isActive,
  running: dealRunning(d),
  products: d.products.map((p: any) => ({
    productId: p.product.productId, sku: p.product.sku, name: p.product.name, nameEn: p.product.nameEn,
    color: p.product.color, size: p.product.size, imageUrl: p.product.imageUrl, standardPrice: Number(p.product.standardPrice),
  })),
});

const toInput = (body: any): DealInput => ({
  name: body.name, nameEn: body.nameEn || null, buyQty: body.buyQty, freeQty: body.freeQty,
  startsAt: body.startsAt ? new Date(body.startsAt) : null, endsAt: body.endsAt ? new Date(body.endsAt) : null,
  isActive: body.isActive ?? true, productIds: body.productIds,
});

/** Only the shop's own products, and none already in another running deal. */
async function checkProducts(shopId: number, productIds: number[], exceptDealId?: number) {
  if ((await dealRepository.countOwnProducts(shopId, productIds)) !== new Set(productIds).size) throw notFound('Some products were not found');
  const taken = await dealRepository.productsInOtherRunningDeals(productIds, exceptDealId);
  if (taken.length) throw fail(`Already in another deal: ${taken.join(', ')}`, 409);
}

class DealController {
  async list(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { deals: (await dealRepository.list(shopIdOf(req))).map(view) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const input = toInput(req.body);
      assertValidDeal(input);
      if (input.isActive) await checkProducts(shopId, input.productIds);
      else if ((await dealRepository.countOwnProducts(shopId, input.productIds)) !== new Set(input.productIds).size) throw notFound('Some products were not found');
      const deal = await dealRepository.create(shopId, input);
      audit(req, 'create', 'deal', deal.dealId, { name: deal.name, buy: deal.buyQty, free: deal.freeQty });
      res.status(201).json({ success: true, data: { deal: view(deal) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const dealId = idParam(req.params.id);
      const before = await dealRepository.find(dealId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Deal not found');
      const merged = { ...toInput({ ...before, productIds: before.products.map((p: any) => p.productId), ...req.body }) };
      assertValidDeal(merged);
      if (merged.isActive) await checkProducts(before.shopId, merged.productIds, dealId);
      const deal = await dealRepository.update(dealId, merged);
      audit(req, 'update', 'deal', dealId, req.body);
      res.json({ success: true, data: { deal: view(deal) } });
    } catch (error) {
      next(error);
    }
  }

  /** Checkout preview: money off from each shop's deals for this cart (priced here, never trusted from the browser). */
  async quote(req: any, res: any, next: any) {
    try {
      const customerId = req.user?.role === ROLES.customer ? req.user.userId : null;
      const result = await orderRepository.transaction(async (tx) => {
        const { priced, shopOf } = await priceLines(req.body.items, customerId, { orderRepository, pricingRepository }, tx);
        const bills = splitByShop(priced, shopOf);
        const rules = await dealRepository.rulesForShops(bills.map((b) => b.shopId), tx);
        return bills.map((b) => ({ shopId: b.shopId, ...billDeals(b.lines, rules.get(b.shopId) ?? []) }));
      });
      res.json({ success: true, data: { shops: result.filter((s) => s.discount > 0) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new DealController();
