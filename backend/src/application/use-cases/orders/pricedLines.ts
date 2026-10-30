import { fail } from '../../../domain/errors';
import { unitPriceFor, activePromoPrice } from '../../../domain/pricing';
import { qtyByProduct, OrderItemStatus } from '../../../domain/orderRules';
import { shippingFee } from '../../../domain/shipping';
import type { Tx } from '../../../domain/interfaces/Transaction';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IPricingRepository } from '../../../domain/interfaces/IPricingRepository';
import type { IShippingRepository } from '../../../domain/interfaces/IShippingRepository';

export interface CartLine {
  productId: number;
  qty: number;
}

/**
 * Takes the pieces out of stock and prices every line for this customer
 * (their step price for the quantity or the shop front price; a running promotion or
 * their regular-customer percent when cheaper), with today's cost.
 */
export async function takeAndPrice(
  lines: CartLine[],
  customerId: number | null,
  deps: { orderRepository: IOrderRepository; pricingRepository: IPricingRepository },
  tx: Tx,
) {
  if (!lines?.length) throw fail('Order must contain at least one item');
  const merged = qtyByProduct(lines);
  const productIds = [...merged.keys()];

  const products: Map<number, any> = await deps.orderRepository.productsForSale(productIds, tx);
  for (const product of products.values()) {
    if (!product.isActive) throw fail(`${product.name} is no longer sold`, 409);
  }
  await deps.orderRepository.moveStock(merged, tx);
  const tiers = await deps.pricingRepository.tierMap(customerId, productIds, tx);
  const discountPercent = await deps.pricingRepository.discountPercent(customerId, tx);

  return productIds.map((productId) => {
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
}

export async function quoteShipping(shippingRepository: IShippingRepository, courier: string, pieces: number, tx: Tx) {
  const rate = await shippingRepository.find(courier, tx);
  if (!rate || !rate.isActive) throw fail('Selected courier is not available');
  return shippingFee(rate, pieces);
}
