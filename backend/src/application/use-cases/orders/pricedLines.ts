import type { StockMoveRef } from '../../../domain/stockMoves';
import { fail } from '../../../domain/errors';
import { unitPriceFor, activePromoPrice } from '../../../domain/pricing';
import { qtyByProduct, OrderItemStatus } from '../../../domain/orderRules';
import { shippingFee, shippingFor } from '../../../domain/shipping';
import type { Tx } from '../../../domain/interfaces/Transaction';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';

export interface CartLine {
  productId: number;
  qty: number;
}

/**
 * Prices every line for this customer (their step price for the quantity or the shop front price;
 * a running promotion or their regular-customer percent when cheaper), with today's cost.
 * Reads only: nothing leaves the shelf (used to check a coupon before ordering).
 * `onlyShopId`: every product must belong to this shop (a POS sale or a bill edit never takes
 * another shop's goods); another shop's product answers "not found", like any record outside the shop.
 */
export async function priceLines(
  lines: CartLine[],
  customerId: number | null,
  deps: { orderRepository: IOrderRepository; pricingRepository: IPricingRepository },
  tx: Tx,
  { onlyShopId }: { onlyShopId?: number } = {},
) {
  if (!lines?.length) throw fail('Order must contain at least one item');
  const merged = qtyByProduct(lines);
  const productIds = [...merged.keys()];

  const products: Map<number, any> = await deps.orderRepository.productsForSale(productIds, tx);
  for (const product of products.values()) {
    if (onlyShopId && product.shopId !== onlyShopId) throw fail('Some products were not found', 404);
    if (!product.isActive) throw fail(product.name + ' is no longer sold', 409);
  }
  const tiers = await deps.pricingRepository.tierMap(customerId, productIds, tx);
  const discountPercent = await deps.pricingRepository.discountPercent(customerId, tx);

  const priced = productIds.map((productId) => {
    const product = products.get(productId);
    const qty = merged.get(productId)!;
    return {
      productId,
      qty,
      unitPrice: unitPriceFor(Number(product.standardPrice), tiers.get(productId), qty, activePromoPrice(product), discountPercent),
      costPrice: Number(product.costPrice),
      status: 'normal' as OrderItemStatus,
    };
  });
  // Goods total per category, for a coupon limited to one category.
  const byCategory = new Map<number | null, number>();
  for (const line of priced) {
    const category = products.get(line.productId).categoryId ?? null;
    byCategory.set(category, (byCategory.get(category) ?? 0) + line.unitPrice * line.qty);
  }
  // Which shop and category each product belongs to (a cart from several shops becomes one bill per shop).
  const shopOf = new Map<number, number>(productIds.map((id) => [id, products.get(id).shopId as number]));
  const categoryOf = new Map<number, number | null>(productIds.map((id) => [id, products.get(id).categoryId ?? null]));
  return { priced, merged, byCategory, shopOf, categoryOf };
}

/** Takes the pieces out of stock and prices every line (see priceLines). */
export async function takeAndPrice(
  lines: CartLine[],
  customerId: number | null,
  deps: { orderRepository: IOrderRepository; pricingRepository: IPricingRepository },
  tx: Tx,
  ref?: StockMoveRef,
  opts: { onlyShopId?: number } = {},
) {
  const { priced, merged } = await priceLines(lines, customerId, deps, tx, opts);
  await deps.orderRepository.moveStock(merged, tx, ref);
  return priced;
}

/** Shipping for a bill; paid on delivery adds the courier's COD fee (and needs a courier that collects cash). */
export async function quoteShipping(shippingRepository: IShippingRepository, courier: string, pieces: number, tx: Tx, cod = false) {
  const rate = await shippingRepository.find(courier, tx);
  if (!rate || !rate.isActive) throw fail('Selected courier is not available');
  if (cod && !rate.codEnabled) throw fail('This courier does not collect cash on delivery');
  return shippingFor(rate, pieces, cod);
}
