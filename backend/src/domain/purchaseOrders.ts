import { round2 } from './money';

export type PurchaseOrderStatus = 'draft' | 'sent' | 'received' | 'cancelled';

// draft → sent → received; a draft may be received straight away; cancel before receiving.
const NEXT: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  draft: ['sent', 'received', 'cancelled'],
  sent: ['received', 'cancelled'],
  received: [],
  cancelled: [],
};

export const poMayMove = (from: PurchaseOrderStatus, to: PurchaseOrderStatus) => NEXT[from].includes(to);
/** Lines and supplier can change until the order is sent. */
export const poEditable = (status: PurchaseOrderStatus) => status === 'draft';
export const poTotal = (lines: { qty: number; costPerUnit: number }[]) => round2(lines.reduce((t, l) => t + l.qty * l.costPerUnit, 0));
