import productRepository from '../../infrastructure/repositories/ProductRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import { saveProductImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { presentProduct } from '../../application/presenters/ProductPresenter';
import { ROLES, isAdmin, isSalesDesk } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { groupProducts, priceRange } from '../../domain/productGroups';
import { audit, idParam, pageParams } from './http';

class ProductController {
  // Public shop list. Guests see the shop front price; a customer sees their own prices.
  async list(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const { search, page, limit } = pageParams(req.query, 60);
      const result = await productRepository.list({
        search, page, limit,
        categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
        // Hidden products are for the back office only.
        includeInactive: isSalesDesk(role) && req.query.includeInactive === 'true',
      });
      const tiers = role === ROLES.customer
        ? await pricingRepository.tierMap(req.user.userId, result.products.map((p) => p.productId))
        : new Map();
      res.json({
        success: true,
        data: { ...result, products: result.products.map((p) => presentProduct(p, role, tiers.get(p.productId))) },
      });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const product = await productRepository.findById(idParam(req.params.id));
      if (!product || (!product.isActive && !isSalesDesk(role))) throw notFound('Product not found');
      const tiers = role === ROLES.customer ? (await pricingRepository.tierMap(req.user.userId, [product.productId])).get(product.productId) : [];
      res.json({ success: true, data: { product: presentProduct(product, role, tiers) } });
    } catch (error) {
      next(error);
    }
  }

  // Shop front cards: one per product family, with its colours/sizes as variants.
  async groups(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const { search, page, limit } = pageParams(req.query, 40);
      const products = await productRepository.listFamilies({
        search,
        categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
      });
      const tiers = role === ROLES.customer
        ? await pricingRepository.tierMap(req.user.userId, products.map((p) => p.productId))
        : new Map();
      const all = groupProducts(products);
      const groups = all.slice((page - 1) * limit, page * limit).map(({ key, items }) => {
        const variants = items.map((p) => presentProduct(p, role, tiers.get(p.productId)));
        const price = priceRange(variants.map((v) => v.price));
        return {
          key,
          name: variants[0].name,
          categoryId: variants[0].categoryId,
          category: variants[0].category,
          imageUrl: variants.find((v) => v.imageUrl)?.imageUrl ?? null,
          minPrice: price.min,
          maxPrice: price.max,
          inStock: variants.some((v) => v.inStock),
          hasStepPrice: variants.some((v) => v.tiers.length > 1),
          variants,
        };
      });
      res.json({ success: true, data: { groups, total: all.length, page, limit } });
    } catch (error) {
      next(error);
    }
  }

  async stockSummary(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await productRepository.stockSummary() });
    } catch (error) {
      next(error);
    }
  }

  // Employees may add products, but cost and opening stock are admin only (stock normally comes from imports).
  async create(req: any, res: any, next: any) {
    try {
      const data = { ...req.body };
      if (!isAdmin(req.user.role)) {
        delete data.costPrice;
        delete data.stockQty;
      }
      const product = await productRepository.create(data);
      audit(req, 'create', 'product', product.productId, data);
      res.status(201).json({ success: true, data: { product: presentProduct(product, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  // Employee: name only. Admin: everything (price, cost, stock count, SKU, hide/show).
  async update(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const before = await productRepository.findById(productId);
      if (!before) throw notFound('Product not found');

      const data = isAdmin(req.user.role) ? { ...req.body } : { name: req.body.name };
      if (data.name === undefined) delete data.name;
      if (!Object.keys(data).length) throw fail('Nothing to update');

      const product = await productRepository.update(productId, data);
      const priceChanged = data.standardPrice !== undefined && Number(before.standardPrice) !== Number(data.standardPrice);
      audit(req, priceChanged ? 'price_change' : 'update', 'product', productId, {
        before: { name: before.name, standardPrice: Number(before.standardPrice), costPrice: Number(before.costPrice), stockQty: before.stockQty },
        changes: data,
      });
      res.json({ success: true, data: { product: presentProduct(product, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadImage(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const productId = idParam(req.params.id);
      const before = await productRepository.findById(productId);
      if (!before) throw notFound('Product not found');
      saved = await saveProductImage(req.file.buffer, req.file.mimetype);
      const product = await productRepository.update(productId, { imageUrl: saved });
      await removePublicFile(before.imageUrl);
      res.json({ success: true, data: { product: presentProduct(product, req.user.role) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const product = await productRepository.findById(productId);
      if (!product) throw notFound('Product not found');
      await productRepository.delete(productId);
      await removePublicFile(product.imageUrl);
      audit(req, 'delete', 'product', productId, { sku: product.sku, name: product.name });
      res.json({ success: true, message: 'Product deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProductController();
