import { describe, it, expect } from 'vitest';
import { weightedAverageCost } from './stockCost';
import { shippingFee } from './shipping';
import { parseRange, shopDayKey, dayKeysBetween } from './shopTime';

describe('weightedAverageCost', () => {
  it('blends shelf stock and the new round', () => {
    expect(weightedAverageCost(10, 40, 10, 60)).toBe(50);
  });
  it('takes the new cost when the shelf is empty (or negative)', () => {
    expect(weightedAverageCost(0, 40, 12, 90)).toBe(90);
    expect(weightedAverageCost(-3, 40, 12, 90)).toBe(90);
  });
});

describe('shippingFee', () => {
  it('charges the base fee for the first piece and the extra for each further one', () => {
    expect(shippingFee({ baseFee: 35, extraPerItem: 5 }, 1)).toBe(35);
    expect(shippingFee({ baseFee: 35, extraPerItem: 5 }, 4)).toBe(50);
    expect(shippingFee({ baseFee: 35, extraPerItem: 5 }, 0)).toBe(0);
  });
});

describe('shop time (UTC+7)', () => {
  it('a sale at 01:00 Bangkok time belongs to that Bangkok day', () => {
    // 2026-10-28 01:00 +07:00 = 2026-10-27 18:00 UTC
    expect(shopDayKey(new Date('2026-10-27T18:00:00Z'))).toBe('2026-10-28');
  });

  it('a range covers whole shop days', () => {
    const r = parseRange('2026-10-01', '2026-10-31');
    expect(r.from.toISOString()).toBe('2026-09-30T17:00:00.000Z');
    expect(r.to.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(dayKeysBetween(r.fromKey, r.toKey)).toHaveLength(31);
  });

  it('rejects an end before the start', () => {
    expect(() => parseRange('2026-10-10', '2026-10-01')).toThrow();
  });
});
