import { ROLES } from '../../domain/roles';
import { unitPriceFor, PriceTier } from '../../domain/pricing';

// Guests and customers never get stock numbers or cost, only "can buy / sold out".
// Customers also get their own step prices. Staff see stock; only admin sees cost.
export function presentProduct(product: any, role?: string | null, tiers: PriceTier[] = []) {
  const standardPrice = Number(product.standardPrice);
  const view: any = {
    productId: product.productId,
    sku: product.sku,
    name: product.name,
    categoryId: product.categoryId,
    category: product.category?.name ?? null,
    color: product.color,
    size: product.size,
    imageUrl: product.imageUrl,
    standardPrice,
    price: unitPriceFor(standardPrice, tiers, 1),
    tiers,
    inStock: product.stockQty > 0,
    isActive: product.isActive,
  };

  if (role === ROLES.admin || role === ROLES.employee) {
    view.stockQty = product.stockQty;
  }
  if (role === ROLES.admin) {
    view.costPrice = Number(product.costPrice);
    view.stockValue = Number(product.costPrice) * product.stockQty;
  }
  return view;
}
