// Sales tools: "buy X get Y free" deals, Facebook Lives with their line-up, and the CF numbers.
// Deal rules match backend/src/domain/deals.ts.

export interface DealBadge {
  dealId: number;
  name: string;
  nameEn: string | null;
  buyQty: number;
  freeQty: number;
  endsAt: string | null;
}

export interface DealProduct {
  productId: number;
  sku: string;
  name: string;
  nameEn: string | null;
  color: string | null;
  size: string | null;
  imageUrl: string | null;
  standardPrice: number;
}

export interface Deal {
  dealId: number;
  shopId: number;
  name: string;
  nameEn: string | null;
  buyQty: number;
  freeQty: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  running: boolean;
  products: DealProduct[];
}

export interface DealInput {
  name: string;
  nameEn?: string | null;
  buyQty: number;
  freeQty: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
  productIds: number[];
}

/** Money off from deals for one shop's bill in the cart (checkout preview). */
export interface DealQuote {
  shopId: number;
  discount: number;
  applied: { dealId: number; name: string; discount: number }[];
}

export type LiveStatus = 'scheduled' | 'live' | 'ended';

export interface LiveItem {
  itemId?: number;
  code: string;
  livePrice: number | null;
  productId: number;
  sku?: string;
  name?: string;
  nameEn?: string | null;
  color?: string | null;
  size?: string | null;
  imageUrl?: string | null;
  standardPrice?: number;
  inStock?: boolean;
}

export interface CfStats {
  orders: number;
  paid: number;
  cancelled: number;
  /** Paid out of made, in percent (null when no CF bills). */
  conversion: number | null;
  revenue: number;
}

export interface LiveSession {
  liveId: number;
  shopId: number;
  title: string;
  startsAt: string;
  endedAt: string | null;
  status: LiveStatus;
  liveUrl: string | null;
  note: string | null;
  items: LiveItem[];
  stats?: CfStats;
}

export interface LiveInput {
  title: string;
  startsAt: string;
  liveUrl?: string | null;
  note?: string | null;
  items: { productId: number; code: string; livePrice?: number | null }[];
}

export interface CfReport {
  from: string;
  to: string;
  totals: CfStats;
  lives: (CfStats & { liveId: number; title: string; startsAt: string; status: LiveStatus })[];
}

export const LIVE_STATUS_TONE: Record<LiveStatus, string> = {
  scheduled: 'badge-info',
  live: 'badge-danger',
  ended: 'badge-neutral',
};

/** Suggested next code for a line-up: A1, A2, … after the highest used. */
export function nextLiveCode(codes: string[]): string {
  const nums = codes.map((c) => /^A(\d+)$/i.exec(c)?.[1]).filter(Boolean).map(Number);
  return `A${(nums.length ? Math.max(...nums) : 0) + 1}`;
}

/** A promotion ending this soon is shown as a flash sale with a countdown. */
export const FLASH_SALE_HOURS = 48;
export const isFlashSale = (endsAt: string | null | undefined, now: number = Date.now()) => {
  if (!endsAt) return false;
  const left = new Date(endsAt).getTime() - now;
  return left > 0 && left <= FLASH_SALE_HOURS * 3_600_000;
};
