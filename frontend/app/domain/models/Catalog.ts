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
  standardPrice: number;
  /** The viewer's price for one piece (their own step price for a customer). */
  price: number;
  tiers: PriceTier[];
  inStock: boolean;
  isActive: boolean;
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
  variants: Product[];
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

/** Unit price for a quantity: the highest step reached, otherwise the shop price. */
export function unitPriceFor(standardPrice: number, tiers: PriceTier[] | undefined, qty: number) {
  let best: PriceTier | null = null;
  for (const tier of tiers ?? []) {
    if (qty >= tier.minQty && (!best || tier.minQty > best.minQty)) best = tier;
  }
  return best ? best.price : standardPrice;
}

/** Same rule as the server: base fee for the first piece, extra for each further piece. */
export function shippingFee(rate: Pick<ShippingRate, 'baseFee' | 'extraPerItem'>, pieces: number) {
  if (pieces <= 0) return 0;
  return rate.baseFee + rate.extraPerItem * (pieces - 1);
}

// Laos: all provinces with their districts in one list.
export interface LaoDistrict { districtId: number; provinceId: number; nameLo: string; nameEn: string }
export interface LaoProvince { provinceId: number; nameLo: string; nameEn: string; districts: LaoDistrict[] }

// Thailand: loaded one level at a time (77 provinces, ~7,400 sub-districts).
export interface Province { provinceId: number; nameTh: string; nameEn: string }
export interface District { districtId: number; provinceId: number; nameTh: string; nameEn: string }
export interface SubDistrict { subDistrictId: number; districtId: number; nameTh: string; nameEn: string; zipcode: string | null }
