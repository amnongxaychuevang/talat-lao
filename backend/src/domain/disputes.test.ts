import { describe, expect, it } from 'vitest';
import { mayAct, mayOpenDispute, sideOf } from './disputes';

describe('mayOpenDispute', () => {
  it('only the buyer, once money may have changed hands', () => {
    expect(mayOpenDispute({ status: 'shipped', customerId: 5 }, 5)).toBe(true);
    expect(mayOpenDispute({ status: 'shipped', customerId: 5 }, 6)).toBe(false);
    expect(mayOpenDispute({ status: 'pending_payment', customerId: 5 }, 5)).toBe(false);
    expect(mayOpenDispute({ status: 'pending_payment', slipUrl: 'x.png', customerId: 5 }, 5)).toBe(true);
    expect(mayOpenDispute({ status: 'cancelled', customerId: 5 }, 5)).toBe(false);
  });
});

describe('mayAct', () => {
  it('everyone writes while it is going; nobody after it ended', () => {
    expect(mayAct('shop', 'message', 'open')).toBe(true);
    expect(mayAct('platform', 'message', 'escalated')).toBe(true);
    expect(mayAct('customer', 'message', 'resolved')).toBe(false);
  });
  it('either party asks the platform, once', () => {
    expect(mayAct('customer', 'escalate', 'open')).toBe(true);
    expect(mayAct('shop', 'escalate', 'open')).toBe(true);
    expect(mayAct('shop', 'escalate', 'escalated')).toBe(false);
    expect(mayAct('platform', 'escalate', 'open')).toBe(false);
  });
  it('the shop cannot close a complaint on its own', () => {
    expect(mayAct('shop', 'resolve', 'open')).toBe(false);
    expect(mayAct('shop', 'cancel', 'open')).toBe(false);
    expect(mayAct('customer', 'resolve', 'open')).toBe(true);
    expect(mayAct('platform', 'resolve', 'escalated')).toBe(true);
    expect(mayAct('customer', 'cancel', 'escalated')).toBe(true);
  });
});

describe('sideOf', () => {
  const d = { customerId: 1, shopId: 9 };
  it('the buyer first, then the platform admin (never the shop), then the shop team', () => {
    expect(sideOf(d, { userId: 1, isPlatformAdmin: true, shopRole: 'owner' })).toBe('customer');
    expect(sideOf(d, { userId: 2, isPlatformAdmin: false, shopRole: 'staff' })).toBe('shop');
    expect(sideOf(d, { userId: 2, isPlatformAdmin: false, shopRole: 'pack_team' })).toBeNull();
    expect(sideOf(d, { userId: 3, isPlatformAdmin: true, shopRole: null })).toBe('platform');
    expect(sideOf(d, { userId: 3, isPlatformAdmin: true, shopRole: 'owner' })).toBe('platform');
    expect(sideOf(d, { userId: 4, isPlatformAdmin: false, shopRole: null })).toBeNull();
  });
});
