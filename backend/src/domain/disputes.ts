// Order complaints (disputes). The customer opens one on a bill; the customer and the shop write to
// each other in its thread. Either side may ask the platform admin to step in. It ends when the
// customer is satisfied (resolved), withdraws it (cancelled), or the platform admin decides (resolved).
// Customers pay shops directly, so a refund agreed here is paid by the shop and recorded on the bill.

export type DisputeStatus = 'open' | 'escalated' | 'resolved' | 'cancelled';
export type DisputeSide = 'customer' | 'shop' | 'platform';

export const DISPUTE_REASONS = ['not_received', 'wrong_item', 'damaged', 'not_as_described', 'missing_items', 'other'] as const;

/** A complaint can be opened once money may have changed hands: paid, on its way, delivered (or a slip was sent). */
export function mayOpenDispute(order: { status: string; slipUrl?: string | null; customerId: number | null }, userId: number) {
  if (order.customerId !== userId) return false;
  if (['paid', 'confirmed', 'packed', 'shipped', 'pack_failed'].includes(order.status)) return true;
  return order.status === 'pending_payment' && !!order.slipUrl;
}

export const isActiveDispute = (status: DisputeStatus) => status === 'open' || status === 'escalated';

type Action = 'message' | 'escalate' | 'cancel' | 'resolve';

/** Who may do what, in which state. */
export function mayAct(side: DisputeSide, action: Action, status: DisputeStatus): boolean {
  if (!isActiveDispute(status)) return false;
  switch (action) {
    case 'message':
      return true;
    case 'escalate':
      // Either party may ask the platform; once asked, asking again changes nothing.
      return status === 'open' && (side === 'customer' || side === 'shop');
    case 'cancel':
      return side === 'customer';
    case 'resolve':
      // The customer closes it when satisfied; the platform admin decides. The shop cannot close it alone.
      return side === 'customer' || side === 'platform';
    default:
      return false;
  }
}

/**
 * Which side a person is on in a dispute: the buyer first (a shop owner may buy elsewhere), then the
 * platform admin (who decides, and has owner rights in every shop, so must never count as the shop),
 * then the shop's own team.
 */
export function sideOf(
  dispute: { customerId: number; shopId: number },
  viewer: { userId: number; isPlatformAdmin: boolean; shopRole: string | null | undefined },
): DisputeSide | null {
  if (dispute.customerId === viewer.userId) return 'customer';
  if (viewer.isPlatformAdmin) return 'platform';
  if (viewer.shopRole && ['owner', 'manager', 'staff'].includes(viewer.shopRole)) return 'shop';
  return null;
}
