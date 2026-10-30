import productRepository from '../../infrastructure/repositories/ProductRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import { saveProductImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { presentProduct } from '../../application/presenters/ProductPresenter';
import { ROLES, isAdmin, isSalesDesk } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { assertValidPromotion, percentOff } from '../../domain/pricing';
import { BEST_SELLER_DAYS, MAX_PRODUCT_IMAGES, groupKey, groupProducts, priceRange, rankBestSellers } from '../../domain/productGroups';
import { PAID_STATUSES } from '../../domain/orderRules';
import { LOW_STOCK_AT } from '../../domain/stockCost';
import { audit, idParam, pageParams } from './http';

const PROMO_FIELDS = ['promoPrice', 'promoStartsAt', 'promoEndsAt'] as const;

// Clearing the promotion price clears its dates too. Otherwise the result must be a valid promotion
// when the promotion itself changes, or the shop price changes under one that has not ended yet.
function checkPromotion(data: any, result: any) {
  if (data.promoPrice === null) {
    Object.assign(data, { promoStartsAt: null, promoEndsAt: null });
    return;
  }
  const promoChanged = PROMO_FIELDS.some((key) => data[key] !== undefined);
  const stillRunning = result.promoEndsAt && new Date(result.promoEndsAt) > new Date();
  if (promoChanged || (data.standardPrice !== undefined && stillRunning)) {
    assertValidPromotion(Number(result.standardPrice), result);
  }
}

interface ViewerPrices { tiers: Map<number, any>; discountPercent: number | null }

// A signed-in customer's own prices (step prices for these products, percent off everything); none for anyone else.
async function viewerPrices(req: any, productIds: number[]): Promise<ViewerPrices> {
  if (req.user?.role !== ROLES.customer) return { tiers: new Map(), discountPercent: null };
  const [tiers, discountPercent] = await Promise.all([
    pricingRepository.tierMap(req.user.userId, productIds),
    pricingRepository.discountPercent(req.user.userId),
  ]);
  return { tiers, discountPercent };
}

// One shop card: the family's variants as each viewer may see them.
function presentGroup(key: string, items: any[], role: string | undefined, prices: ViewerPrices) {
  const variants = items.map((p) => presentProduct(p, role, prices.tiers.get(p.productId), prices.discountPercent));
  const price = priceRange(variants.map((v) => v.price));
  // On the card: the best saving among the variants on promotion, the price before, and the first end.
  const onPromo = variants.filter((v) => v.promoPrice != null && v.price < v.standardPrice);
  const promo = onPromo.length ? {
    percentOff: Math.max(...onPromo.map((v) => percentOff(v.standardPrice, v.price))),
    regularMinPrice: Math.min(...variants.map((v) => v.standardPrice)),
    endsAt: onPromo.map((v) => new Date(v.promoEndsAt)).sort((a, b) => a.getTime() - b.getTime())[0],
  } : null;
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
    promo,
    variants,
  };
}

class ProductController {
  // Public shop list. Guests see the shop front price; a customer sees their own prices.
  async list(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const { search, page, limit } = pageParams(req.query, 60);
      const result = await productRepository.list({
        search, page, limit,
        categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
        // Hidden products are for the back office only, and so is the low stock filter (stock is staff-only).
        includeInactive: isSalesDesk(role) && req.query.includeInactive === 'true',
        lowStockAt: isSalesDesk(role) && req.query.lowStock === 'true' ? LOW_STOCK_AT : undefined,
      });
      const prices = await viewerPrices(req, result.products.map((p) => p.productId));
      res.json({
        success: true,
        data: { ...result, products: result.products.map((p) => presentProduct(p, role, prices.tiers.get(p.productId), prices.discountPercent)) },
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
      const prices = await viewerPrices(req, [product.productId]);
      res.json({ success: true, data: { product: presentProduct(product, role, prices.tiers.get(product.productId), prices.discountPercent) } });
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
      const prices = await viewerPrices(req, products.map((p) => p.productId));
      const all = groupProducts(products);
      const groups = all.slice((page - 1) * limit, page * limit).map(({ key, items }) => presentGroup(key, items, role, prices));
      res.json({ success: true, data: { groups, total: all.length, page, limit } });
    } catch (error) {
      next(error);
    }
  }

  // Shop front "ຂາຍດີ": the families that sold the most lately, still in stock. Ranks only, no sold counts.
  async bestSellers(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const limit = Math.min(Math.max(parseInt(String(req.query.limit), 10) || 10, 1), 20);
      const since = new Date(Date.now() - BEST_SELLER_DAYS * 24 * 60 * 60 * 1000);
      const [products, sold] = await Promise.all([
        productRepository.listFamilies(),
        productRepository.soldQtySince(since, PAID_STATUSES),
      ]);
      const inStock = groupProducts(products).filter((g) => g.items.some((p) => p.stockQty > 0));
      const ranked = rankBestSellers(inStock, sold, limit);
      const prices = await viewerPrices(req, ranked.flatMap((g) => g.items.map((p) => p.productId)));
      const groups = ranked.map(({ key, items, rank }) => ({ ...presentGroup(key, items, role, prices), rank }));
      res.json({ success: true, data: { groups } });
    } catch (error) {
      next(error);
    }
  }

  // Product page (shareable link): the whole family with its photos and description, priced for the viewer.
  async family(req: any, res: any, next: any) {
    try {
      const role = req.user?.role;
      const productId = idParam(req.params.id);
      const items = await productRepository.findFamily(productId, { includeInactive: isSalesDesk(role) });
      const selected = items.find((p) => p.productId === productId);
      if (!selected) throw notFound('Product not found');
      const prices = await viewerPrices(req, items.map((p) => p.productId));
      // Main photo of each colour/size first, then its extra photos; the same file only once.
      const seen = new Set<string>();
      const images = items.flatMap((p) => [
        ...(p.imageUrl ? [{ imageId: null as number | null, productId: p.productId, url: p.imageUrl }] : []),
        ...p.images.map((img) => ({ imageId: img.imageId as number | null, productId: p.productId, url: img.url })),
      ]).filter((img) => !seen.has(img.url) && seen.add(img.url));
      const description = [selected, ...items].map((p) => p.description?.trim()).find(Boolean) ?? null;
      res.json({ success: true, data: { productId, group: { ...presentGroup(groupKey(selected), items, role, prices), description, images } } });
    } catch (error) {
      next(error);
    }
  }

  async addImage(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const productId = idParam(req.params.id);
      if (!(await productRepository.findById(productId))) throw notFound('Product not found');
      const count = await productRepository.countImages(productId);
      if (count >= MAX_PRODUCT_IMAGES) throw fail(`A product can have at most ${MAX_PRODUCT_IMAGES} extra photos`);
      saved = await saveProductImage(req.file.buffer, req.file.mimetype);
      const image = await productRepository.addImage(productId, saved, count);
      audit(req, 'create', 'product_image', image.imageId, { productId, url: saved });
      res.status(201).json({ success: true, data: { images: await productRepository.imagesOf(productId) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async removeImage(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const image = await productRepository.findImage(idParam(req.params.imageId));
      if (!image || image.productId !== productId) throw notFound('Photo not found');
      await productRepository.deleteImage(image.imageId);
      await removePublicFile(image.url);
      audit(req, 'delete', 'product_image', image.imageId, { productId, url: image.url });
      res.json({ success: true, data: { images: await productRepository.imagesOf(productId) } });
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
        for (const key of PROMO_FIELDS) delete data[key];
      }
      checkPromotion(data, data);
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
      // Checked against the product as it will be, e.g. a lower shop price under a running promotion.
      checkPromotion(data, { ...before, ...data });

      const product = await productRepository.update(productId, data);
      const priceChanged = (data.standardPrice !== undefined && Number(before.standardPrice) !== Number(data.standardPrice))
        || PROMO_FIELDS.some((key) => data[key] !== undefined);
      audit(req, priceChanged ? 'price_change' : 'update', 'product', productId, {
        before: {
          name: before.name, standardPrice: Number(before.standardPrice), costPrice: Number(before.costPrice), stockQty: before.stockQty,
          promoPrice: before.promoPrice == null ? null : Number(before.promoPrice), promoStartsAt: before.promoStartsAt, promoEndsAt: before.promoEndsAt,
        },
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
      const gallery = await productRepository.imagesOf(productId);
      await productRepository.delete(productId); // the photo rows go with it (cascade); the files below
      await removePublicFile(product.imageUrl);
      for (const image of gallery) await removePublicFile(image.url);
      audit(req, 'delete', 'product', productId, { sku: product.sku, name: product.name });
      res.json({ success: true, message: 'Product deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProductController();
