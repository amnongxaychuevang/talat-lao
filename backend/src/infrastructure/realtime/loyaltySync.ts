import loyaltyRepository from '../repositories/LoyaltyRepository';
import { ledgerChanges } from '../../domain/loyalty';

/**
 * After a bill changed: write what the ledger still needs for it (earn once delivered and paid;
 * on cancel, give used points back and take earned ones). Safe to call any number of times.
 */
export async function syncLoyalty(order: {
  orderId: number; customerId: number | null; status: string; paidAt?: unknown;
  subtotal?: unknown; discount?: unknown; pointsUsed?: number | null;
}) {
  if (!order.customerId) return;
  const [rules, written] = await Promise.all([loyaltyRepository.rules(), loyaltyRepository.forOrder(order.orderId)]);
  const changes = ledgerChanges({
    customerId: order.customerId, status: order.status, paidAt: order.paidAt,
    subtotal: Number(order.subtotal ?? 0), discount: Number(order.discount ?? 0), pointsUsed: order.pointsUsed ?? 0,
  }, written, rules);
  for (const c of changes) await loyaltyRepository.add({ userId: order.customerId, orderId: order.orderId, ...c });
}
