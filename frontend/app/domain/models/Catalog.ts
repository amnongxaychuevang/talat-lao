import type { DealBadge } from './Sales';
export interface ShopBadge {
  shopId: number;
  name: string;
  slug: string;
  logoUrl?: string | null;
}

export interface Category {
  categoryId: number;
  name: string;
  /** English name for the English shop; null = the Lao name is shown. */
  nameEn?: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface PriceTier {
  minQty: number;
  price: number;
}

/**
 * A product as the API shapes it for the viewer: guests and customers get only
 * `inStock`; staff also get `stockQty`; admin also gets `costPrice` and `stockValue`.
 */
export interface Product {
  productId: number;
  sku: string;
  /** The maker's barcode (EAN/UPC); the POS scanner reads this or the SKU. */
  barcode?: string | null;
  name: string;
  nameEn?: string | null;
  /** Optional; most shops that sell one kind of thing leave it empty. */
  brand: string | null;
  categoryId: number | null;
  category: string | null;
  categoryEn?: string | null;
  shopId?: number;
  shop?: ShopBadge | null;
  color: string | null;
  /** English colour (the shop's, or filled from the server's colour list). */
  colorEn?: string | null;
  size: string | null;
  imageUrl: string | null;
  /** Plain text for the product page (line breaks kept). */
  description: string | null;
  descriptionEn?: string | null;
  standardPrice: number;
  /** The viewer's price for one piece (their own step price for a customer). */
  price: number;
  tiers: PriceTier[];
  /** Promotion price while one runs (everyone sees it), with its end; null otherwise. */
  promoPrice: number | null;
  promoEndsAt: string | null;
  /** The signed-in regular customer's percent off, already in `price`; null otherwise. */
  memberDiscount?: number | null;
  inStock: boolean;
  isActive: boolean;
  /** Admin only: the promotion as saved, also before it starts and after it ended. */
  promo?: { price: number | null; startsAt: string | null; endsAt: string | null };
  stockQty?: number;
  /** Staff only: receiving bills ask for an expiry date (an option per product). */
  tracksExpiry?: boolean;
  mfgDate?: string | null;
  expiryDate?: string | null;
  costPrice?: number;
  stockValue?: number;
}

/** One shop card: products with the same name and category, e.g. a shirt in several colours and sizes. */
/** Stars of a family: average to one decimal (null = no reviews yet) and how many. */
export interface RatingSummary { average: number | null; count: number }

/** A customer's review as the shop shows it (short name only). */
export interface ProductReview {
  reviewId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  name: string;
  color: string | null;
  colorEn: string | null;
  size: string | null;
}

/** Admin moderation row. */
export interface AdminReview {
  reviewId: number;
  rating: number;
  comment: string | null;
  isHidden: boolean;
  createdAt: string;
  user: { userId: number; username: string; fullName: string | null };
  product: { productId: number; sku: string; name: string };
  item: { orderId: number };
}

export interface ProductGroup {
  key: string;
  rating?: RatingSummary;
  name: string;
  nameEn?: string | null;
  brand: string | null;
  categoryId: number | null;
  category: string | null;
  categoryEn?: string | null;
  shopId?: number;
  shop?: ShopBadge | null;
  imageUrl: string | null;
  minPrice: number;
  maxPrice: number;
  inStock: boolean;
  hasStepPrice: boolean;
  /** Best saving among the variants on promotion, the price before it, and the first end. */
  promo: { percentOff: number; regularMinPrice: number; endsAt: string } | null;
  /** A running "buy X get Y free" deal on this card. */
  deal?: DealBadge | null;
  /** On the product page's suggestions: really bought on the same bills (not just the same category). */
  boughtTogether?: boolean;
  variants: Product[];
}

/** An extra photo for the product page; imageId is null for a variant's main photo. */
export interface ProductPhoto {
  imageId: number | null;
  productId: number;
  url: string;
}

/** The product page: the whole family, its photos (main photo of each variant first) and description. */
export interface ProductFamily extends ProductGroup {
  description: string | null;
  descriptionEn?: string | null;
  images: ProductPhoto[];
  /** Pieces left per variant (product page only, shown to everyone). */
  stock: Array<{ productId: number; qty: number }>;
}

/** A shop card in the "ຂາຍດີ" row: its rank only, never how many sold. */
export interface RankedProductGroup extends ProductGroup {
  rank: number;
}

export interface ProductInput {
  sku?: string;
  barcode?: string | null;
  name?: string;
  nameEn?: string | null;
  brand?: string | null;
  categoryId?: number | null;
  color?: string;
  colorEn?: string | null;
  size?: string;
  standardPrice?: number;
  costPrice?: number;
  stockQty?: number;
  isActive?: boolean;
  tracksExpiry?: boolean;
  mfgDate?: string | null;
  expiryDate?: string | null;
  description?: string | null;
  descriptionEn?: string | null;
  /** Admin only; null clears the promotion. Dates are ISO strings. */
  promoPrice?: number | null;
  promoStartsAt?: string | null;
  promoEndsAt?: string | null;
}

/** One product with a customer's step prices, for the price editor. */
export interface CustomerProductPrice {
  productId: number;
  sku: string;
  name: string;
  category: string | null;
  isActive: boolean;
  standardPrice: number;
  tiers: PriceTier[];
}

export type Courier = 'anousith' | 'hal' | 'mixay' | 'pickup';
export const COURIERS: Courier[] = ['anousith', 'hal', 'mixay', 'pickup'];

export interface ShippingRate {
  courier: Courier;
  label: string;
  baseFee: number;
  extraPerItem: number;
  /** Where the shop drops parcels off for this courier (back office only). */
  originBranch: string | null;
  /** The courier collects cash on delivery, for this fee on top of shipping. */
  codEnabled: boolean;
  codFee: number;
  /** The courier's parcel-tracking page, {no} = tracking number. */
  trackingUrl: string | null;
  isActive: boolean;
  sortOrder: number;
}

/**
 * Unit price for a quantity: the highest step reached, otherwise the shop price.
 * A running promotion and a regular customer's percent each win only when cheaper: no stacking
 * (same rule as the server, which prices the order again).
 */
export function unitPriceFor(
  standardPrice: number, tiers: PriceTier[] | undefined, qty: number, promoPrice?: number | null, discountPercent?: number | null,
) {
  let best: PriceTier | null = null;
  for (const tier of tiers ?? []) {
    if (qty >= tier.minQty && (!best || tier.minQty > best.minQty)) best = tier;
  }
  let price = best ? best.price : standardPrice;
  if (promoPrice != null) price = Math.min(price, promoPrice);
  if (discountPercent) price = Math.min(price, Math.round(standardPrice * (100 - discountPercent)) / 100);
  return price;
}

/** Same rule as the server: base fee for the first piece, extra for each further piece. */
export function shippingFee(rate: Pick<ShippingRate, 'baseFee' | 'extraPerItem'>, pieces: number) {
  if (pieces <= 0) return 0;
  return rate.baseFee + rate.extraPerItem * (pieces - 1);
}

/** Shipping as the customer pays it: plus the courier's COD fee when paid on delivery. */
export function shippingFor(rate: Pick<ShippingRate, 'baseFee' | 'extraPerItem' | 'codFee'>, pieces: number, cod: boolean) {
  return shippingFee(rate, pieces) + (cod ? Number(rate.codFee || 0) : 0);
}

/** Same rule as the server.
 *
 * The courier's own tracking page for a parcel: the shop saves the courier's address with {no}
 * where the parcel number goes. Null when there is no number or no (valid) address.
 */
export function trackingLink(template: string | null | undefined, trackingNo: string | null | undefined): string | null {
  const no = (trackingNo ?? '').trim();
  const url = (template ?? '').trim();
  if (!no || !isTrackingTemplate(url)) return null;
  return url.split('{no}').join(encodeURIComponent(no));
}

/** An http(s) address with a {no} place for the parcel number. */
export const isTrackingTemplate = (url: string) => /^https?:\/\/[^\s]+$/i.test(url) && url.includes('{no}');

/** A colour as the visitor reads it: the English name of the first variant that has one, in English. */
export const colorNameOf = (variants: Pick<Product, 'color' | 'colorEn'>[], color: string, english: boolean) =>
  (english && variants.find((v) => (v.color ?? '') === color && v.colorEn)?.colorEn) || color;

/** Shop front orders; "recommended" is the shop's own order. */
export const SHOP_SORTS = ['recommended', 'newest', 'best_selling', 'price_asc', 'price_desc'] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];
export interface ShopFilter { sort?: ShopSort; inStock?: boolean; onSale?: boolean; minPrice?: number; maxPrice?: number }

// Lao address lists: every province with its districts, in one list.
export interface District { districtId: number; provinceId: number; nameLo: string; nameEn: string }
export interface Province { provinceId: number; nameLo: string; nameEn: string; districts: District[] }

/** Whole percent off the shop price, for a "−20%" badge (same as the server). */
export function percentOff(regularPrice: number, price: number) {
  return regularPrice > 0 && price < regularPrice ? Math.round((1 - price / regularPrice) * 100) : 0;
}
