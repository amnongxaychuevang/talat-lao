import dealRepository from '../../modules/sales/infrastructure/PrismaDealRepository';
import { resolveColorEn } from '../../domain/colors';
import reviewRepository from '../../infrastructure/repositories/ReviewRepository';
import wishlistRepository from '../../infrastructure/repositories/WishlistRepository';
import stockAlertRepository from '../../infrastructure/repositories/StockAlertRepository';
import cartRepository, { type CartLine } from '../../infrastructure/repositories/CartRepository';
import stockMovementRepository from '../../infrastructure/repositories/StockMovementRepository';
import { moveTotals } from '../../domain/stockMoves';
import { ratingSummary } from '../../domain/reviews';
import productRepository from '../../infrastructure/repositories/ProductRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import { saveProductImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { presentProduct, presentShelfStock } from '../../application/presenters/ProductPresenter';
import { ROLES, effectiveRole, isAdmin, isSalesDesk } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { assertValidPromotion, percentOff } from '../../domain/pricing';
import { BEST_SELLER_DAYS, MAX_PRODUCT_IMAGES, SOLD_LINE_STATUSES, groupKey, groupProducts, priceRange, rankBestSellers, sortAndFilterGroups, SHOP_SORTS, type ShopFilter, type ShopSort, type SortableGroup } from '../../domain/productGroups';
import { PAID_STATUSES } from '../../domain/orderRules';
import { LOW_STOCK_AT } from '../../domain/stockCost';
import { audit, idParam, pageParams, requireShopId, shopIdOf } from './http';
import { EXPIRY_WARN_DAYS } from '../../domain/expiry';
import { shopDayKey } from '../../domain/shopTime';
import { expiryRows, expirySummary, rowsWithin } from '../../application/presenters/ExpiryPresenter';

const PROMO_FIELDS = ['promoPrice', 'promoStartsAt', 'promoEndsAt'] as const;
/** Cards under "bought together" on the product page. */
const RELATED_COUNT = 8;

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

type RunningDeals = Awaited<ReturnType<typeof dealRepository.runningByProduct>>;
interface ViewerPrices { tiers: Map<number, any>; discountPercent: number | null; deals: RunningDeals }

// A signed-in customer's own prices (step prices for these products, percent off everything); none for anyone else.
// Also the running "buy X get Y free" deals of these products (the same for everyone).
async function viewerPrices(req: any, productIds: number[]): Promise<ViewerPrices> {
  const deals = await dealRepository.runningByProduct(productIds);
  if (req.user?.role !== ROLES.customer) return { tiers: new Map(), discountPercent: null, deals };
  const [tiers, discountPercent] = await Promise.all([
    pricingRepository.tierMap(req.user.userId, productIds),
    pricingRepository.discountPercent(req.user.userId),
  ]);
  return { tiers, discountPercent, deals };
}

/**
 * The role a viewer has for one shop's products. Staff rights (stock, cost, hidden products) apply only
 * inside a shop they work in; in any other shop an owner or employee is a plain shopper.
 */
type RoleOf = (shopId: number | null | undefined) => string | undefined;
const roleOf = (req: any): RoleOf => (shopId) => {
  const u = req.user;
  if (!u) return undefined;
  if (u.role === ROLES.admin) return ROLES.admin;
  const membership = (u.memberships as { shopId: number; role: string }[] | undefined)?.find((m) => m.shopId === shopId);
  return effectiveRole({ role: u.role, shopRole: membership?.role ?? null }) ?? undefined;
};

// One shop card: the family's variants as each viewer may see them.
/** Stars for a family: every visible rating of its products. */
const familyRating = (items: { productId: number }[], ratings?: Map<number, number[]>) =>
  ratingSummary(items.flatMap((p) => ratings?.get(p.productId) ?? []));

function presentGroup(key: string, items: any[], role: RoleOf, prices: ViewerPrices, ratings?: Map<number, number[]>) {
  const variants = items.map((p) => presentProduct(p, role(p.shopId), prices.tiers.get(p.productId), prices.discountPercent));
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
    // One English name for the family: the first variant that has one.
    nameEn: variants.find((v) => v.nameEn)?.nameEn ?? null,
    brand: variants.find((v) => v.brand)?.brand ?? null,
    categoryId: variants[0].categoryId,
    category: variants[0].category,
    categoryEn: variants[0].categoryEn,
    shopId: variants[0].shopId ?? 1,
    shop: variants[0].shop ?? null,
    imageUrl: variants.find((v) => v.imageUrl)?.imageUrl ?? null,
    minPrice: price.min,
    maxPrice: price.max,
    inStock: variants.some((v) => v.inStock),
    hasStepPrice: variants.some((v) => v.tiers.length > 1),
    rating: familyRating(items, ratings),
    promo,
    // "Buy 2 get 1" on this card: the deal of any of its variants.
    deal: items.map((p) => prices.deals.get(p.productId)).find(Boolean) ?? null,
    variants,
  };
}

/** Shop front sort and filter from the query string; anything unknown is ignored. */
function shopFilter(q: any): ShopFilter {
  const money = (v: unknown) => {
    const n = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  return {
    sort: SHOP_SORTS.includes(q.sort) ? (q.sort as ShopSort) : 'recommended',
    inStock: q.inStock === '1' || q.inStock === 'true',
    onSale: q.onSale === '1' || q.onSale === 'true',
    minPrice: money(q.minPrice),
    maxPrice: money(q.maxPrice),
  };
}

class ProductController {
  // Public shop list. Guests see the shop front price; a customer sees their own prices.
  async list(req: any, res: any, next: any) {
    try {
      const role = roleOf(req);
      const staff = isSalesDesk(req.user);
      const { search, page, limit } = pageParams(req.query, 60);
      const shopId = staff ? shopIdOf(req) : (req.query.shopId ? idParam(req.query.shopId) : undefined);
      const result = await productRepository.list({
        search, page, limit,
        shopId,
        categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
        brand: req.query.brand ? String(req.query.brand) : undefined,
        // Hidden products are for the back office only, and so is the low stock filter (stock is staff-only).
        includeInactive: staff && req.query.includeInactive === 'true',
        openShopsOnly: !staff,
        lowStockAt: staff && req.query.lowStock === 'true' ? LOW_STOCK_AT : undefined,
      });
      const prices = await viewerPrices(req, result.products.map((p) => p.productId));
      res.json({
        success: true,
        data: { ...result, products: result.products.map((p) => presentProduct(p, role(p.shopId), prices.tiers.get(p.productId), prices.discountPercent)) },
      });
    } catch (error) {
      next(error);
    }
  }

  /** POS scanner: one product by barcode or SKU (staff; hidden products are refused). */
  async lookup(req: any, res: any, next: any) {
    try {
      const code = String(req.query.code ?? '').trim();
      if (!code) throw fail('Scan or type a code');
      const product = await productRepository.findByCode(code);
      const sid = shopIdOf(req);
      if (!product || !product.isActive || (sid && product.shopId !== sid)) throw notFound('No product with this code');
      res.json({ success: true, data: { product: presentProduct(product, effectiveRole(req.user)) } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const product = await productRepository.findById(idParam(req.params.id));
      const role = product ? roleOf(req)(product.shopId) : undefined;
      // A hidden product exists only for the staff of its own shop.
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
      const role = roleOf(req);
      const { search, page, limit } = pageParams(req.query, 40);
      const products = await productRepository.listFamilies({
        search,
        shopId: req.query.shopId ? idParam(req.query.shopId) : undefined,
        categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined,
        brand: req.query.brand ? String(req.query.brand) : undefined,
      });
      const filter = shopFilter(req.query);
      const [prices, sold, ratings] = await Promise.all([
        viewerPrices(req, products.map((p) => p.productId)),
        // Pieces sold lately, only needed for the "best selling" order.
        filter.sort === 'best_selling'
          ? productRepository.soldQtySince(new Date(Date.now() - BEST_SELLER_DAYS * 86_400_000), PAID_STATUSES, SOLD_LINE_STATUSES)
          : Promise.resolve(new Map<number, number>()),
        reviewRepository.ratingsByProduct(),
      ]);
      // Priced for this viewer first, so the price order and range use the price they see.
      const cards = groupProducts(products).map(({ key, items }) => {
        const view = presentGroup(key, items, role, prices, ratings);
        const facts: SortableGroup = {
          minPrice: view.minPrice, maxPrice: view.maxPrice, inStock: view.inStock, onSale: !!view.promo,
          newestAt: Math.max(...items.map((p) => new Date(p.createdAt).getTime())),
          soldQty: items.reduce((n, p) => n + (sold.get(p.productId) ?? 0), 0),
        };
        return { view, ...facts };
      });
      const kept = sortAndFilterGroups(cards, filter);
      const groups = kept.slice((page - 1) * limit, page * limit).map((c) => c.view);
      res.json({ success: true, data: { groups, total: kept.length, page, limit } });
    } catch (error) {
      next(error);
    }
  }

  /** Sales desk: a product's stock card (newest first), with pieces in/out over the range. */
  async stockCard(req: any, res: any, next: any) {
    try {
      const product = await productRepository.findById(idParam(req.params.id));
      const sid = shopIdOf(req);
      if (!product || (sid && product.shopId !== sid)) throw notFound('Product not found');
      const { page, limit } = pageParams(req.query, 50);
      const from = req.query.from ? new Date(String(req.query.from)) : undefined;
      const to = req.query.to ? new Date(String(req.query.to)) : undefined;
      const { all, ...result } = await stockMovementRepository.list(product.productId, { from, to, page, limit });
      res.json({
        success: true,
        data: {
          product: { productId: product.productId, sku: product.sku, name: product.name, color: product.color, size: product.size, stockQty: product.stockQty },
          ...result,
          totals: moveTotals(all),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Customer: the cart kept on the server, with the products priced for them (only those still on sale). */
  async myCart(req: any, res: any, next: any) {
    try {
      const saved = await cartRepository.find(req.user.userId);
      const lines = ((saved?.items as CartLine[]) ?? []).filter((l) => l.qty > 0);
      const products = await Promise.all(lines.map((l) => productRepository.findById(l.productId)));
      const onSale = lines.map((l, i) => ({ line: l, product: products[i] })).filter((x) => x.product?.isActive);
      const prices = await viewerPrices(req, onSale.map((x) => x.product!.productId));
      res.json({
        success: true,
        data: { items: onSale.map((x) => ({ qty: x.line.qty, product: presentProduct(x.product, roleOf(req)(x.product!.shopId), prices.tiers.get(x.product!.productId), prices.discountPercent) })) },
      });
    } catch (error) {
      next(error);
    }
  }

  async saveMyCart(req: any, res: any, next: any) {
    try {
      await cartRepository.save(req.user.userId, req.body.items, req.body.lang === 'en' ? 'en' : 'lo');
      res.json({ success: true, data: null });
    } catch (error) {
      next(error);
    }
  }

  /** Anyone: tell me when this sold-out product is back (guests give an e-mail). */
  async requestStockAlert(req: any, res: any, next: any) {
    try {
      const product = await productRepository.findById(idParam(req.params.id));
      if (!product || !product.isActive) throw notFound('Product not found');
      if (product.stockQty > 0) throw fail('This product is in stock now', 409);
      const userId = req.user?.role === ROLES.customer ? req.user.userId : null;
      const email = req.body.email?.trim() || null;
      if (!userId && !email) throw fail('Please give an e-mail address');
      await stockAlertRepository.add({ productId: product.productId, userId, email, lang: req.body.lang === 'en' ? 'en' : 'lo' });
      res.status(201).json({ success: true, data: { waiting: true } });
    } catch (error) {
      next(error);
    }
  }

  /** Customer: their saved cards (whole families, priced for them), newest first, plus the saved ids. */
  async wishlist(req: any, res: any, next: any) {
    try {
      const role = roleOf(req);
      const ids = await wishlistRepository.productIds(req.user.userId);
      const saved = new Set(ids);
      const products = ids.length ? await productRepository.listFamilies() : [];
      const families = groupProducts(products).filter(({ items }) => items.some((p) => saved.has(p.productId)));
      // Newest saved first: by the position of the family's first saved id.
      const order = (items: { productId: number }[]) => Math.min(...items.filter((p) => saved.has(p.productId)).map((p) => ids.indexOf(p.productId)));
      families.sort((a, b) => order(a.items) - order(b.items));
      const [prices, ratings] = await Promise.all([
        viewerPrices(req, families.flatMap((f) => f.items.map((p) => p.productId))),
        reviewRepository.ratingsByProduct(),
      ]);
      res.json({ success: true, data: { productIds: ids, groups: families.map(({ key, items }) => presentGroup(key, items, role, prices, ratings)) } });
    } catch (error) {
      next(error);
    }
  }

  async addToWishlist(req: any, res: any, next: any) {
    try {
      const product = await productRepository.findById(idParam(req.params.productId));
      if (!product || !product.isActive) throw notFound('Product not found');
      await wishlistRepository.add(req.user.userId, product.productId);
      res.json({ success: true, data: { productIds: await wishlistRepository.productIds(req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  /** Takes the whole card off: every product of the family this one belongs to. */
  async removeFromWishlist(req: any, res: any, next: any) {
    try {
      const family = await productRepository.findFamily(idParam(req.params.productId), { includeInactive: true });
      await wishlistRepository.remove(req.user.userId, family.map((p) => p.productId));
      res.json({ success: true, data: { productIds: await wishlistRepository.productIds(req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  // Shop front "ຂາຍດີ": the families that sold the most lately, still in stock. Ranks only, no sold counts.
  async bestSellers(req: any, res: any, next: any) {
    try {
      const role = roleOf(req);
      const limit = Math.min(Math.max(parseInt(String(req.query.limit), 10) || 10, 1), 20);
      const shopId = req.query.shopId ? idParam(req.query.shopId) : undefined;
      const since = new Date(Date.now() - BEST_SELLER_DAYS * 24 * 60 * 60 * 1000);
      const [products, sold] = await Promise.all([
        productRepository.listFamilies({ shopId }),
        productRepository.soldQtySince(since, PAID_STATUSES, SOLD_LINE_STATUSES),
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

  /**
   * Product page: "people who bought this also bought" — families that shared paid bills with this one
   * (last 180 days), topped up with more from the same shop and category when there are few.
   */
  async boughtTogether(req: any, res: any, next: any) {
    try {
      const role = roleOf(req);
      const selected = (await productRepository.findFamily(idParam(req.params.id)));
      if (!selected.length) throw notFound('Product not found');
      const ownKey = groupKey(selected[0]);
      const shared = await productRepository.boughtWith(selected.map((p) => p.productId), new Date(Date.now() - 180 * 86_400_000), PAID_STATUSES);
      const families = groupProducts(await productRepository.listFamilies())
        .filter((g) => g.key !== ownKey && g.items.some((p) => p.stockQty > 0));
      const score = (items: { productId: number }[]) => items.reduce((t, p) => t + (shared.get(p.productId) ?? 0), 0);
      const picked = families.filter((g) => score(g.items) > 0).sort((a, b) => score(b.items) - score(a.items)).slice(0, RELATED_COUNT);
      if (picked.length < RELATED_COUNT) {
        const near = families.filter((g) => !picked.includes(g) && g.items[0].shopId === selected[0].shopId && g.items[0].categoryId === selected[0].categoryId);
        picked.push(...near.slice(0, RELATED_COUNT - picked.length));
      }
      const prices = await viewerPrices(req, picked.flatMap((g) => g.items.map((p) => p.productId)));
      res.json({ success: true, data: { groups: picked.map(({ key, items }) => ({ ...presentGroup(key, items, role, prices), boughtTogether: score(items) > 0 })) } });
    } catch (error) {
      next(error);
    }
  }

  // Product page (shareable link): the whole family with its photos and description, priced for the viewer.
  async family(req: any, res: any, next: any) {
    try {
      const role = roleOf(req);
      const productId = idParam(req.params.id);
      // Hidden variants only for the staff of the shop they belong to.
      const items = (await productRepository.findFamily(productId, { includeInactive: !!req.user }))
        .filter((p) => p.isActive || isSalesDesk(role(p.shopId)));
      const selected = items.find((p) => p.productId === productId);
      if (!selected) throw notFound('Product not found');
      const [prices, ratings] = await Promise.all([
        viewerPrices(req, items.map((p) => p.productId)),
        reviewRepository.ratingsByProduct(items.map((p) => p.productId)),
      ]);
      // Main photo of each colour/size first, then its extra photos; the same file only once.
      const seen = new Set<string>();
      const images = items.flatMap((p) => [
        ...(p.imageUrl ? [{ imageId: null as number | null, productId: p.productId, url: p.imageUrl }] : []),
        ...p.images.map((img) => ({ imageId: img.imageId as number | null, productId: p.productId, url: img.url })),
      ]).filter((img) => !seen.has(img.url) && seen.add(img.url));
      const description = [selected, ...items].map((p) => p.description?.trim()).find(Boolean) ?? null;
      const descriptionEn = [selected, ...items].map((p) => p.descriptionEn?.trim()).find(Boolean) ?? null;
      const stock = presentShelfStock(items);
      res.json({ success: true, data: { productId, group: { ...presentGroup(groupKey(selected), items, role, prices, ratings), description, descriptionEn, images, stock } } });
    } catch (error) {
      next(error);
    }
  }

  async addImage(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const productId = idParam(req.params.id);
      const product = await productRepository.findById(productId);
      const sid = shopIdOf(req);
      if (!product || (sid && product.shopId !== sid)) throw notFound('Product not found');
      const count = await productRepository.countImages(productId);
      if (count >= MAX_PRODUCT_IMAGES) throw fail(`A product can have at most ${MAX_PRODUCT_IMAGES} extra photos`);
      const targetShopId = product.shopId ?? (sid || undefined);
      saved = await saveProductImage(req.file.buffer, req.file.mimetype, targetShopId);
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
      const product = await productRepository.findById(productId);
      const sid = shopIdOf(req);
      if (!product || (sid && product.shopId !== sid)) throw notFound('Product not found');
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

  // Brands in use, for the filters (optionally within one category). Empty = the filter stays hidden.
  async brands(req: any, res: any, next: any) {
    try {
      const staff = isSalesDesk(req.user);
      res.json({ success: true, data: { brands: await productRepository.brands({ includeInactive: staff, shopId: staff ? shopIdOf(req) : undefined, categoryId: req.query.categoryId ? idParam(req.query.categoryId) : undefined }) } });
    } catch (error) {
      next(error);
    }
  }

  // Lots on the shelf by expiry date. ?days=60 (default) shows expired and expiring within 60 days; ?days=all everything.
  async expiry(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const shopId = shopIdOf(req);
      const days = req.query.days === 'all' ? null : Math.min(Math.max(parseInt(String(req.query.days), 10) || EXPIRY_WARN_DAYS, 0), 3650);
      const [tracking, products] = await Promise.all([productRepository.anyTracksExpiry(shopId), productRepository.expiryStock({ search, shopId })]);
      const all = expiryRows(products, shopDayKey(new Date()));
      const rows = rowsWithin(all, days);
      res.json({
        success: true,
        data: { tracking, rows: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit, days, summary: expirySummary(all) },
      });
    } catch (error) {
      next(error);
    }
  }

  async stockSummary(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await productRepository.stockSummary(shopIdOf(req)) });
    } catch (error) {
      next(error);
    }
  }

  // Employees may add products, but cost and opening stock are admin only (stock normally comes from imports).
  async create(req: any, res: any, next: any) {
    try {
      const data = { ...req.body, shopId: requireShopId(req) };
      const role = effectiveRole(req.user);
      if (!isAdmin(req.user)) {
        delete data.costPrice;
        delete data.stockQty;
        for (const key of PROMO_FIELDS) delete data[key];
      }
      checkPromotion(data, data);
      data.colorEn = resolveColorEn(data.color, data.colorEn);
      if (!data.sku || typeof data.sku !== 'string' || !data.sku.trim()) {
        const prefix = 'TL';
        let candidate = `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
        while (await productRepository.findBySku(candidate)) {
          candidate = `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
        }
        data.sku = candidate;
      }
      const product = await productRepository.create(data);
      if (product.stockQty > 0) await stockMovementRepository.record(product.productId, product.stockQty, { reason: 'opening', userId: req.user.userId });
      audit(req, 'create', 'product', product.productId, data);
      res.status(201).json({ success: true, data: { product: presentProduct(product, role) } });
    } catch (error) {
      next(error);
    }
  }

  // Employee: name only. Admin: everything (price, cost, stock count, SKU, hide/show).
  async update(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const before = await productRepository.findById(productId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Product not found');

      const role = effectiveRole(req.user);
      const data = isAdmin(req.user) ? { ...req.body } : { name: req.body.name, nameEn: req.body.nameEn };
      if (data.name === undefined) delete data.name;
      if (!Object.keys(data).length) throw fail('Nothing to update');
      // Taken down by the platform (a report was upheld): the shop cannot put it back on sale.
      if (before.blockedAt && data.isActive === true) throw fail('This product was taken down by the marketplace and cannot be put back on sale', 403);
      // Checked against the product as it will be, e.g. a lower shop price under a running promotion.
      checkPromotion(data, { ...before, ...data });
      // A new colour without its own English name gets the list's name (an old one would be wrong).
      if (data.color !== undefined || data.colorEn !== undefined) {
        data.colorEn = resolveColorEn(data.color ?? before.color, data.colorEn !== undefined ? data.colorEn : (data.color !== undefined && data.color !== before.color ? null : before.colorEn));
      }

      const product = await productRepository.update(productId, data);
      if (product.stockQty !== before.stockQty) {
        await stockMovementRepository.record(productId, product.stockQty - before.stockQty, { reason: 'manual', userId: req.user.userId });
      }
      const priceChanged = (data.standardPrice !== undefined && Number(before.standardPrice) !== Number(data.standardPrice))
        || PROMO_FIELDS.some((key) => data[key] !== undefined);
      audit(req, priceChanged ? 'price_change' : 'update', 'product', productId, {
        before: {
          name: before.name, standardPrice: Number(before.standardPrice), costPrice: Number(before.costPrice), stockQty: before.stockQty,
          promoPrice: before.promoPrice == null ? null : Number(before.promoPrice), promoStartsAt: before.promoStartsAt, promoEndsAt: before.promoEndsAt,
        },
        changes: data,
      });
      res.json({ success: true, data: { product: presentProduct(product, role) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadImage(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const productId = idParam(req.params.id);
      const before = await productRepository.findById(productId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Product not found');
      const targetShopId = before.shopId ?? (sid || undefined);
      saved = await saveProductImage(req.file.buffer, req.file.mimetype, targetShopId);
      const product = await productRepository.update(productId, { imageUrl: saved });
      await removePublicFile(before.imageUrl);
      res.json({ success: true, data: { product: presentProduct(product, effectiveRole(req.user)) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const productId = idParam(req.params.id);
      const product = await productRepository.findById(productId);
      const sid = shopIdOf(req);
      if (!product || (sid && product.shopId !== sid)) throw notFound('Product not found');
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
