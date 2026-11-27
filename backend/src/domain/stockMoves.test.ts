import { describe, it, expect } from 'vitest';
import { moveTotals } from './stockMoves';

describe('stock card totals', () => {
  it('adds pieces in and out', () => {
    expect(moveTotals([{ qtyChange: 10 }, { qtyChange: -3 }, { qtyChange: -2 }, { qtyChange: 4 }])).toEqual({ in: 14, out: 5 });
    expect(moveTotals([])).toEqual({ in: 0, out: 0 });
  });
});
