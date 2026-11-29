import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Category, Product, ProductGroup, ProductFamily, ProductInput, ProductPhoto, Province, RankedProductGroup, ShippingRate, Courier, ShopFilter, RatingSummary, ProductReview, AdminReview } from '../../domain/models/Catalog';
import type { ExpiryPage } from '../../domain/models/Expiry';
import type { StockCard } from '../../domain/models/Stock';

// Shop front and product admin: categories, products, couriers and the address lists.
export const catalogRepository = {
  // Categories
  async getCategories(includeInactive = false, shopId?: number) {
    const res = await useApiClient()<ApiResponse<{ categories: Category[] }>>(withQuery(API_ENDPOINTS.categories.list, { includeInactive: includeInactive || undefined, shopId }));
    return res.data.categories;
  },

  async createCategory(input: Partial<Category>) {
    const res = await useApiClient()<ApiResponse<{ category: Category }>>(API_ENDPOINTS.categories.list, { method: 'POST', body: input });
    return res.data.category;
  },

  async updateCategory(categoryId: number, input: Partial<Category>) {
    const res = await useApiClient()<ApiResponse<{ category: Category }>>(path(API_ENDPOINTS.categories.detail, { id: categoryId }), { method: 'PUT', body: input });
    return res.data.category;
  },

  async deleteCategory(categoryId: number) {
    await useApiClient()(path(API_ENDPOINTS.categories.detail, { id: categoryId }), { method: 'DELETE' });
  },

  // Products
  async getProducts(params: ListParams & { categoryId?: number; brand?: string; includeInactive?: boolean; lowStock?: boolean } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'products', Product>>>(withQuery(API_ENDPOINTS.products.list, params));
    return res.data;
  },

  /** Brands in use, A–Z; empty when the shop uses none (then no brand filter is shown). */
  async getBrands(categoryId?: number) {
    const res = await useApiClient()<ApiResponse<{ brands: string[] }>>(withQuery(API_ENDPOINTS.products.brands, { categoryId }));
    return res.data.brands;
  },

  /** Lots on the shelf by expiry date: `days` ahead (expired included), or 'all'. */
  async getExpiry(params: ListParams & { days?: number | 'all' } = {}) {
    const res = await useApiClient()<ApiResponse<ExpiryPage>>(withQuery(API_ENDPOINTS.products.expiry, params));
    return res.data;
  },

  /** Shop front: one entry per product family, each with its variants. */
  /** Tell me when this sold-out product is back (guests give an e-mail). */
  async requestStockAlert(productId: number, input: { email?: string; lang: 'lo' | 'en' }) {
    await useApiClient()(path(API_ENDPOINTS.products.stockAlert, { id: productId }), { method: 'POST', body: input });
  },

  /** Customer: the cart kept on the server, products priced for them. */
  async getMyCart() {
    const res = await useApiClient()<ApiResponse<{ items: { qty: number; product: Product }[] }>>(API_ENDPOINTS.cart);
    return res.data.items;
  },

  async saveMyCart(items: { productId: number; qty: number }[], lang: 'lo' | 'en') {
    await useApiClient()(API_ENDPOINTS.cart, { method: 'PUT', body: { items, lang } });
  },

  /** Customer: saved cards (newest first) and the saved product ids. */
  async getWishlist() {
    const res = await useApiClient()<ApiResponse<{ productIds: number[]; groups: ProductGroup[] }>>(API_ENDPOINTS.wishlist);
    return res.data;
  },

  async addToWishlist(productId: number) {
    const res = await useApiClient()<ApiResponse<{ productIds: number[] }>>(path(API_ENDPOINTS.wishlistItem, { productId }), { method: 'PUT' });
    return res.data.productIds;
  },

  /** Takes the whole card (every colour/size of it) off. */
  async removeFromWishlist(productId: number) {
    const res = await useApiClient()<ApiResponse<{ productIds: number[] }>>(path(API_ENDPOINTS.wishlistItem, { productId }), { method: 'DELETE' });
    return res.data.productIds;
  },

  /** Visible reviews of a product's family and its average. */
  async getProductReviews(productId: number) {
    const res = await useApiClient()<ApiResponse<{ summary: RatingSummary; reviews: ProductReview[] }>>(path(API_ENDPOINTS.products.reviews, { id: productId }));
    return res.data;
  },

  /** Customer: stars (and words) for a line of their delivered bill. */
  async saveReview(itemId: number, input: { rating: number; comment?: string }) {
    const res = await useApiClient()<ApiResponse<{ review: { rating: number; comment: string | null } }>>(path(API_ENDPOINTS.itemReview, { itemId }), { method: 'PUT', body: input });
    return res.data.review;
  },

  /** Admin: every review, newest first (hidden: '1' hidden only, '0' shown only). */
  async getAllReviews(params: ListParams & { hidden?: '0' | '1' } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'reviews', AdminReview>>>(withQuery(API_ENDPOINTS.reviews, params));
    return res.data;
  },

  async setReviewHidden(reviewId: number, isHidden: boolean) {
    await useApiClient()(path(API_ENDPOINTS.review, { id: reviewId }), { method: 'PATCH', body: { isHidden } });
  },

  /** A product's stock card, newest first (optional date range). */
  async getStockCard(productId: number, params: ListParams & { from?: string; to?: string } = {}) {
    const res = await useApiClient()<ApiResponse<StockCard>>(withQuery(path(API_ENDPOINTS.products.stockCard, { id: productId }), params));
    return res.data;
  },

  /** POS scanner: the product with this barcode or SKU (404 when none). */
  async lookupProduct(code: string) {
    const res = await useApiClient()<ApiResponse<{ product: Product }>>(withQuery(API_ENDPOINTS.products.lookup, { code }));
    return res.data.product;
  },

  async getProductGroups(params: ListParams & { categoryId?: number; brand?: string; shopId?: number } & ShopFilter = {}) {
    const { inStock, onSale, sort, ...rest } = params;
    const query = { ...rest, sort: sort && sort !== 'recommended' ? sort : undefined, inStock: inStock ? '1' : undefined, onSale: onSale ? '1' : undefined };
    const res = await useApiClient()<ApiResponse<Paged<'groups', ProductGroup>>>(withQuery(API_ENDPOINTS.products.groups, query));
    return res.data;
  },

  /** Shop front "ຂາຍດີ": the families that sold the most lately, best first. */
  async getBestSellers(limit = 10, shopId?: number) {
    const res = await useApiClient()<ApiResponse<{ groups: RankedProductGroup[] }>>(withQuery(API_ENDPOINTS.products.bestSellers, { limit, shopId }));
    return res.data.groups;
  },

  /** Product page: "people who bought this also bought" (topped up with more from the shop). */
  async getBoughtTogether(productId: number) {
    const res = await useApiClient()<ApiResponse<{ groups: ProductGroup[] }>>(path(API_ENDPOINTS.sales.boughtTogether, { id: productId }));
    return res.data.groups;
  },

  async getProduct(productId: number) {
    const res = await useApiClient()<ApiResponse<{ product: Product }>>(path(API_ENDPOINTS.products.detail, { id: productId }));
    return res.data.product;
  },

  async createProduct(input: ProductInput) {
    const res = await useApiClient()<ApiResponse<{ product: Product }>>(API_ENDPOINTS.products.list, { method: 'POST', body: input });
    return res.data.product;
  },

  async updateProduct(productId: number, input: ProductInput) {
    const res = await useApiClient()<ApiResponse<{ product: Product }>>(path(API_ENDPOINTS.products.detail, { id: productId }), { method: 'PUT', body: input });
    return res.data.product;
  },

  async uploadProductImage(productId: number, file: File) {
    const form = new FormData();
    form.append('image', file);
    const res = await useApiClient()<ApiResponse<{ product: Product }>>(path(API_ENDPOINTS.products.image, { id: productId }), { method: 'POST', body: form });
    return res.data.product;
  },

  /** Product page: the family of this product, priced for the viewer, with photos and description. */
  async getProductFamily(productId: number) {
    const res = await useApiClient()<ApiResponse<{ productId: number; group: ProductFamily }>>(path(API_ENDPOINTS.products.family, { id: productId }));
    return res.data;
  },

  /** Extra photos of one product (admin). Each call returns the product's photos as they are now. */
  async addProductPhoto(productId: number, file: File) {
    const form = new FormData();
    form.append('image', file);
    const res = await useApiClient()<ApiResponse<{ images: ProductPhoto[] }>>(path(API_ENDPOINTS.products.images, { id: productId }), { method: 'POST', body: form });
    return res.data.images;
  },

  async deleteProductPhoto(productId: number, imageId: number) {
    const res = await useApiClient()<ApiResponse<{ images: ProductPhoto[] }>>(path(API_ENDPOINTS.products.imageDetail, { id: productId, imageId }), { method: 'DELETE' });
    return res.data.images;
  },

  async deleteProduct(productId: number) {
    await useApiClient()(path(API_ENDPOINTS.products.detail, { id: productId }), { method: 'DELETE' });
  },

  // Shipping
  async getShippingRates(includeInactive = false) {
    const res = await useApiClient()<ApiResponse<{ rates: ShippingRate[] }>>(withQuery(API_ENDPOINTS.shipping.list, { includeInactive: includeInactive || undefined }));
    return res.data.rates;
  },

  async quoteShipping(courier: Courier, qty: number) {
    const res = await useApiClient()<ApiResponse<{ courier: Courier; shippingCost: number }>>(withQuery(API_ENDPOINTS.shipping.quote, { courier, qty }));
    return res.data.shippingCost;
  },

  async updateShippingRate(courier: Courier, input: Partial<ShippingRate>) {
    const res = await useApiClient()<ApiResponse<{ rate: ShippingRate }>>(path(API_ENDPOINTS.shipping.detail, { courier }), { method: 'PUT', body: input });
    return res.data.rate;
  },

  // Lao addresses: every province with its districts
  async getProvinces() {
    const res = await useApiClient()<ApiResponse<{ provinces: Province[] }>>(API_ENDPOINTS.provinces);
    return res.data.provinces;
  },
};
