import { describe, it, expect } from 'vitest';
import { mayReview, ratingSummary, reviewerName } from './reviews';

describe('reviews', () => {
  it('only the customer who received a normal line may review it', () => {
    const order = { status: 'shipped', customerId: 7 };
    expect(mayReview(order, { status: 'normal' }, 7)).toBe(true);
    expect(mayReview(order, { status: 'normal' }, 8)).toBe(false);
    expect(mayReview({ ...order, status: 'paid' }, { status: 'normal' }, 7)).toBe(false);
    expect(mayReview(order, { status: 'freebie' }, 7)).toBe(false);
    expect(mayReview({ ...order, customerId: null }, { status: 'normal' }, null)).toBe(false);
  });
  it('averages to one decimal', () => {
    expect(ratingSummary([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(ratingSummary([])).toEqual({ average: null, count: 0 });
  });
  it('shows a short name only', () => {
    expect(reviewerName('ສົມໃຈ ສີສຸວັນ')).toBe('ສົມໃຈ ສ.');
    expect(reviewerName(null, 'malee')).toBe('malee');
    expect(reviewerName('')).toBe('—');
  });
});
