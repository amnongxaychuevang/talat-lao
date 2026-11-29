import { ROLES } from '../../domain/roles';
import { unitPriceFor, activePromoPrice, PriceTier } from '../../domain/pricing';

// The product page only: pieces left per variant, for everyone (the shop owner wants buyers to see it).
// Lists and cards still give guests and customers only "can buy / sold out"; cost stays admin only.
export function presentShelfStock(products: any[]) {
  return products.map((p) => ({ productId: p.productId as number, qty: Math.max(0, Number(p.stockQty) || 0) }));
}

// Guests and customers never get stock numbers or cost, only "can buy / sold out".
// Customers also get their own step prices. Staff see stock; only admin sees cost.
// Everyone sees a running promotion (price + when it ends); only admin sees the promotion as set up.
// A regular customer's percent (discountPercent) is in their price and shown to them as memberDiscount.
export function presentProduct(product: any, role?: string | null, tiers: PriceTier[] = [], discountPercent: number | null = null) {
  const standardPrice = Number(product.standardPrice);
  const promoPrice = activePromoPrice(product);
  const view: any = {
    productId: product.productId,
    sku: product.sku,
    barcode: product.barcode ?? null,
    name: product.name,
    nameEn: product.nameEn ?? null,
    brand: product.brand ?? null,
    categoryId: product.categoryId,
    category: product.category?.name ?? null,
    categoryEn: product.category?.nameEn ?? null,
    shopId: product.shopId ?? 1,
    shop: product.shop ? { shopId: product.shop.shopId, name: product.shop.name, slug: product.shop.slug, logoUrl: product.shop.logoUrl ?? null } : null,
    color: product.color,
    colorEn: product.colorEn ?? null,
    size: product.size,
    imageUrl: product.imageUrl,
    description: product.description ?? null,
    descriptionEn: product.descriptionEn ?? null,
    standardPrice,
    price: unitPriceFor(standardPrice, tiers, 1, promoPrice, discountPercent),
    tiers,
    promoPrice,
    promoEndsAt: promoPrice != null ? product.promoEndsAt : null,
    memberDiscount: discountPercent,
    inStock: product.stockQty > 0,
    isActive: product.isActive,
  };

  if (role === ROLES.admin || role === ROLES.employee) {
    view.stockQty = product.stockQty;
    // Taken down by the platform: the shop sees why.
    view.blockedAt = product.blockedAt ?? null;
    view.blockedReason = product.blockedReason ?? null;
    view.tracksExpiry = !!product.tracksExpiry;
    view.mfgDate = product.mfgDate ? (product.mfgDate instanceof Date ? product.mfgDate.toISOString().slice(0, 10) : String(product.mfgDate).slice(0, 10)) : null;
    view.expiryDate = product.expiryDate ? (product.expiryDate instanceof Date ? product.expiryDate.toISOString().slice(0, 10) : String(product.expiryDate).slice(0, 10)) : null;
  }
  if (role === ROLES.admin) {
    // The promotion as saved, also before it starts and after it ended (for the product editor).
    view.promo = {
      price: product.promoPrice == null ? null : Number(product.promoPrice),
      startsAt: product.promoStartsAt ?? null,
      endsAt: product.promoEndsAt ?? null,
    };
    view.costPrice = Number(product.costPrice);
    view.stockValue = Number(product.costPrice) * product.stockQty;
  }
  return view;
}
