import { ROLES } from '../../domain/roles';
import { unitPriceFor, activePromoPrice, PriceTier } from '../../domain/pricing';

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
    name: product.name,
    categoryId: product.categoryId,
    category: product.category?.name ?? null,
    color: product.color,
    size: product.size,
    imageUrl: product.imageUrl,
    description: product.description ?? null,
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
