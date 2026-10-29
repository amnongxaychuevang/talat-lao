import { fail } from '../../../domain/errors';
import { unitPriceFor } from '../../../domain/pricing';
import { qtyByProduct, OrderItemStatus } from '../../../domain/orderRules';
import { shippingFee } from '../../../domain/shipping';
import type { Tx } from '../../../infrastructure/database/PrismaClient';

export interface CartLine {
  productId: number;
  qty: number;
}

/**
 * Takes the pieces out of stock and prices every line for this customer
 * (their step price for the quantity, or the shop front price), with today's cost.
 */
export async function takeAndPrice(
  lines: CartLine[],
  customerId: number | null,
  deps: { orderRepository: any; pricingRepository: any },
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

  return productIds.map((productId) => {
    const product = products.get(productId);
    const qty = merged.get(productId)!;
    return {
      productId,
      qty,
      unitPrice: unitPriceFor(Number(product.standardPrice), tiers.get(productId), qty),
      costPrice: Number(product.costPrice),
      status: 'normal' as OrderItemStatus,
    };
  });
}

export async function quoteShipping(shippingRepository: any, courier: string, pieces: number, tx: Tx) {
  const rate = await shippingRepository.find(courier, tx);
  if (!rate || !rate.isActive) throw fail('Selected courier is not available');
  return shippingFee(rate, pieces);
}
