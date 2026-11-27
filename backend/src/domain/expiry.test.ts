import { describe, it, expect } from 'vitest';
import { daysLeft, expiryState, importLineExpiry, shelfLots } from './expiry';

describe('shelfLots', () => {
  const received = [
    { lotNo: 'A', expiryDate: '2027-01-31', qty: 10 },
    { lotNo: 'B', expiryDate: '2027-06-30', qty: 10 },
  ];

  it('keeps the latest-expiring pieces: the earliest were sold or written off first', () => {
    expect(shelfLots(14, received)).toEqual([
      { lotNo: 'A', expiryDate: '2027-01-31', qty: 4 },
      { lotNo: 'B', expiryDate: '2027-06-30', qty: 10 },
    ]);
    expect(shelfLots(6, received)).toEqual([{ lotNo: 'B', expiryDate: '2027-06-30', qty: 6 }]);
  });

  it('shows pieces beyond what was received as undated', () => {
    expect(shelfLots(25, received).at(-1)).toEqual({ lotNo: null, expiryDate: null, qty: 5 });
  });

  it('adds up the same lot received twice and has nothing for an empty shelf', () => {
    expect(shelfLots(30, [...received, { lotNo: 'B', expiryDate: '2027-06-30', qty: 5 }])).toEqual([
      { lotNo: 'A', expiryDate: '2027-01-31', qty: 10 },
      { lotNo: 'B', expiryDate: '2027-06-30', qty: 15 },
      { lotNo: null, expiryDate: null, qty: 5 },
    ]);
    expect(shelfLots(0, received)).toEqual([]);
  });
});

describe('expiryState', () => {
  it('counts the expiry day itself as still good', () => {
    expect(daysLeft('2026-11-01', '2026-11-01')).toBe(0);
    expect(expiryState('2026-11-01', '2026-11-01')).toBe('soon');
    expect(expiryState('2026-10-31', '2026-11-01')).toBe('expired');
  });

  it('warns within the given days', () => {
    expect(expiryState('2026-12-31', '2026-11-01', 60)).toBe('soon');
    expect(expiryState('2027-03-01', '2026-11-01', 60)).toBe('ok');
    expect(expiryState(null, '2026-11-01')).toBe('unknown');
  });
});

describe('importLineExpiry', () => {
  it('needs a date for a product that tracks expiry', () => {
    expect(() => importLineExpiry({ productId: 1 }, true)).toThrow();
    expect(importLineExpiry({ productId: 1, expiryDate: '2027-01-31', lotNo: ' L1 ' }, true))
      .toEqual({ lotNo: 'L1', expiryDate: new Date('2027-01-31T00:00:00Z') });
  });

  it('drops the date for a product that does not', () => {
    expect(importLineExpiry({ productId: 1, expiryDate: '2027-01-31', lotNo: 'L1' }, false)).toEqual({ lotNo: null, expiryDate: null });
  });
});
