import { describe, it, expect } from 'vitest';
import { customerMayCancel, payBy, suggestedWhatsApp, whatsappNumber } from './Order';

describe('whatsappNumber', () => {
  it('turns Lao phones in any common form into 856…', () => {
    expect(whatsappNumber('020 5551 2345')).toBe('8562055512345');
    expect(whatsappNumber('02055512345')).toBe('8562055512345');
    expect(whatsappNumber('2055512345')).toBe('8562055512345');
    expect(whatsappNumber('+856 20 5551 2345')).toBe('8562055512345');
  });

  it('gives up on things that are not phones', () => {
    expect(whatsappNumber('')).toBeNull();
    expect(whatsappNumber(null)).toBeNull();
    expect(whatsappNumber('-')).toBeNull();
  });
});

describe('suggestedWhatsApp', () => {
  it('picks the message that fits the bill', () => {
    expect(suggestedWhatsApp({ status: 'pending_payment', slipStatus: 'none', courier: 'hal' })).toBe('pay');
    expect(suggestedWhatsApp({ status: 'pending_payment', slipStatus: 'rejected', courier: 'hal' })).toBe('slip_rejected');
    expect(suggestedWhatsApp({ status: 'confirmed', slipStatus: 'verified', courier: 'hal' })).toBe('paid');
    expect(suggestedWhatsApp({ status: 'shipped', slipStatus: 'verified', courier: 'hal' })).toBe('shipped');
    expect(suggestedWhatsApp({ status: 'shipped', slipStatus: 'verified', courier: 'pickup' })).toBe('ready_pickup');
    expect(suggestedWhatsApp({ status: 'cancelled', slipStatus: 'none', courier: 'hal' })).toBeNull();
  });
});

describe('payBy / customerMayCancel', () => {
  const bill = { status: 'pending_payment' as const, slipStatus: 'none' as const, channel: 'online' as const, createdAt: '2026-11-01T08:00:00.000Z' };
  it('gives the cancel time of an unpaid online bill', () => {
    expect(payBy(bill, 24)?.toISOString()).toBe('2026-11-02T08:00:00.000Z');
  });
  it('is null when nothing will be cancelled', () => {
    expect(payBy({ ...bill, slipStatus: 'pending_review' }, 24)).toBeNull();
    expect(payBy({ ...bill, channel: 'staff' }, 24)).toBeNull();
    expect(payBy(bill, 0)).toBeNull();
    expect(customerMayCancel({ ...bill, status: 'paid' })).toBe(false);
  });
});
