export interface CreateProductDTO {
  sku: string;
  name: string;
  standardPrice: number;
  costPrice: number;
  category?: string;
  color?: string;
  size?: string;
  stockQty?: number;
}

export interface UpdateProductNameDTO {
  name: string;
}

export interface UpdateProductPriceDTO {
  standardPrice: number;
  costPrice?: number;
}

export interface ProductResponseViewModel {
  id: number;
  sku: string;
  name: string;
  standardPrice: number;
  costPrice?: number; // Only sent to Admins
  stockQty: number;
  category: string;
  color: string;
  size: string;
}
