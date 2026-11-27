// Why a product's shelf count changed (the stock card).
export type StockMoveReason = 'opening' | 'sale' | 'order_edit' | 'cancel' | 'order_delete' | 'return' | 'import' | 'adjustment' | 'manual';

/** What to log a stock change under: the reason and the document behind it. */
export interface StockMoveRef {
  reason: StockMoveReason;
  docNo?: string | null;
  userId?: number | null;
}

/** Pieces in and out over a list of changes (for the card's footer). */
export function moveTotals(moves: { qtyChange: number }[]) {
  return moves.reduce((t, m) => (m.qtyChange >= 0 ? { ...t, in: t.in + m.qtyChange } : { ...t, out: t.out - m.qtyChange }), { in: 0, out: 0 });
}
