import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import productRepository from '../../infrastructure/repositories/ProductRepository';
import userRepository from '../../infrastructure/repositories/UserRepository';
import shippingRepository from '../../infrastructure/repositories/ShippingRepository';
import { assertValidTiers } from '../../domain/pricing';
import { shippingFee } from '../../domain/shipping';
import { fail, notFound } from '../../domain/errors';
import { ROLES } from '../../domain/roles';
import { audit, idParam, shopIdOf } from './http';

// A shop works only with customers who have bought from it (platform admin: every customer).
const requireCustomer = async (customerId: number, shopId?: number) => {
  const customer = await userRepository.getCustomer(customerId, shopId);
  if (!customer) throw notFound('Customer not found');
  return customer;
};

class PricingController {
  // ─── Customer price lists (staff) ────────────────────────
  async customerPrices(req: any, res: any, next: any) {
    try {
      const customerId = idParam(req.params.customerId);
      const shopId = shopIdOf(req);
      await requireCustomer(customerId, shopId);
      const [products, discountPercent] = await Promise.all([
        pricingRepository.listForCustomer(customerId, {
          shopId,
          search: String(req.query.search || '').trim(),
          categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
        }),
        pricingRepository.discountPercent(customerId),
      ]);
      res.json({ success: true, data: { products, discountPercent } });
    } catch (error) {
      next(error);
    }
  }

  async setCustomerPrice(req: any, res: any, next: any) {
    try {
      const customerId = idParam(req.params.customerId);
      const productId = idParam(req.params.productId);
      const shopId = shopIdOf(req);
      await requireCustomer(customerId, shopId);
      const product = await productRepository.findById(productId);
      // Another shop's product answers "not found", like any record outside the shop.
      if (!product || (shopId && product.shopId !== shopId)) throw notFound('Product not found');
      assertValidTiers(req.body.tiers);

      const before = (await pricingRepository.tierMap(customerId, [productId])).get(productId) || [];
      const tiers = await pricingRepository.replaceTiers(customerId, productId, req.body.tiers);
      audit(req, 'price_change', 'customer_price', `${customerId}:${productId}`, { customerId, productId, before, after: tiers });
      res.json({ success: true, data: { productId, tiers } });
    } catch (error) {
      next(error);
    }
  }

  // ─── Shipping rates ──────────────────────────────────────
  async shippingRates(req: any, res: any, next: any) {
    try {
      const includeInactive = req.query.includeInactive === 'true' && req.user?.role === ROLES.admin;
      res.json({ success: true, data: { rates: await shippingRepository.list(includeInactive) } });
    } catch (error) {
      next(error);
    }
  }

  async shippingQuote(req: any, res: any, next: any) {
    try {
      const rate = await shippingRepository.find(String(req.query.courier || ''));
      if (!rate || !rate.isActive) throw fail('Selected courier is not available');
      const pieces = Math.max(0, parseInt(String(req.query.qty), 10) || 0);
      res.json({ success: true, data: { courier: rate.courier, shippingCost: shippingFee(rate, pieces) } });
    } catch (error) {
      next(error);
    }
  }

  async updateShippingRate(req: any, res: any, next: any) {
    try {
      const rate = await shippingRepository.update(String(req.params.courier), req.body);
      audit(req, 'price_change', 'shipping_rate', rate.courier, req.body);
      res.json({ success: true, data: { rate } });
    } catch (error) {
      next(error);
    }
  }
}

export default new PricingController();
