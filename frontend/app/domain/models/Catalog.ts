export interface Category {
  categoryId: number;
  name: string;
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
  name: string;
  categoryId: number | null;
  category: string | null;
  color: string | null;
  size: string | null;
  imageUrl: string | null;
  /** Plain text for the product page (line breaks kept). */
  description: string | null;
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
  costPrice?: number;
  stockValue?: number;
}

/** One shop card: products with the same name and category, e.g. a shirt in several colours and sizes. */
export interface ProductGroup {
  key: string;
  name: string;
  categoryId: number | null;
  category: string | null;
  imageUrl: string | null;
  minPrice: number;
  maxPrice: number;
  inStock: boolean;
  hasStepPrice: boolean;
  /** Best saving among the variants on promotion, the price before it, and the first end. */
  promo: { percentOff: number; regularMinPrice: number; endsAt: string } | null;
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
  images: ProductPhoto[];
}

/** A shop card in the "ຂາຍດີ" row: its rank only, never how many sold. */
export interface RankedProductGroup extends ProductGroup {
  rank: number;
}

export interface ProductInput {
  sku?: string;
  name?: string;
  categoryId?: number | null;
  color?: string;
  size?: string;
  standardPrice?: number;
  costPrice?: number;
  stockQty?: number;
  isActive?: boolean;
  description?: string | null;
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

// Lao address lists: every province with its districts, in one list.
export interface District { districtId: number; provinceId: number; nameLo: string; nameEn: string }
export interface Province { provinceId: number; nameLo: string; nameEn: string; districts: District[] }

/** Whole percent off the shop price, for a "−20%" badge (same as the server). */
export function percentOff(regularPrice: number, price: number) {
  return regularPrice > 0 && price < regularPrice ? Math.round((1 - price / regularPrice) * 100) : 0;
}
