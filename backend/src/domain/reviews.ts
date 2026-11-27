// Reviews: only from the customer who received the goods, one per bill line.

export const MIN_RATING = 1;
export const MAX_RATING = 5;

/** A bill line its customer may review: their own bill, delivered (or handed over), a normal paid line. */
export const mayReview = (o: { status: string; customerId: number | null }, item: { status: string }, viewerId: number | null | undefined) =>
  !!viewerId && o.customerId === viewerId && o.status === 'shipped' && item.status === 'normal';

/** Average to one decimal and the count; no reviews = no average. */
export function ratingSummary(ratings: number[]) {
  if (!ratings.length) return { average: null as number | null, count: 0 };
  const avg = ratings.reduce((t, r) => t + r, 0) / ratings.length;
  return { average: Math.round(avg * 10) / 10, count: ratings.length };
}

/** The name shown under a review: first name and the initial of the next ("ສົມໃຈ ສ."), never the full name. */
export function reviewerName(fullName?: string | null, username?: string | null) {
  const parts = (fullName || username || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return parts.length > 1 ? `${parts[0]} ${[...parts[1]][0]}.` : parts[0];
}
