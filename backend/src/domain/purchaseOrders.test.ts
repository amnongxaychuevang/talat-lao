import { describe, it, expect } from 'vitest';
import { poEditable, poMayMove, poTotal } from './purchaseOrders';

describe('purchase orders', () => {
  it('moves draft → sent → received, cancels before receiving only', () => {
    expect(poMayMove('draft', 'sent')).toBe(true);
    expect(poMayMove('draft', 'received')).toBe(true);
    expect(poMayMove('sent', 'cancelled')).toBe(true);
    expect(poMayMove('received', 'cancelled')).toBe(false);
    expect(poMayMove('cancelled', 'sent')).toBe(false);
  });
  it('can be edited as a draft only, and totals its lines', () => {
    expect(poEditable('draft')).toBe(true);
    expect(poEditable('sent')).toBe(false);
    expect(poTotal([{ qty: 3, costPerUnit: 1000.5 }, { qty: 2, costPerUnit: 250 }])).toBe(3501.5);
  });
});
