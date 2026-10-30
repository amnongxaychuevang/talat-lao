import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Category, Product, ProductGroup, ProductFamily, ProductInput, ProductPhoto, Province, RankedProductGroup, ShippingRate, Courier } from '../../domain/models/Catalog';

// Shop front and product admin: categories, products, couriers and the address lists.
export const catalogRepository = {
  // Categories
  async getCategories(includeInactive = false) {
    const res = await useApiClient()<ApiResponse<{ categories: Category[] }>>(withQuery(API_ENDPOINTS.categories.list, { includeInactive: includeInactive || undefined }));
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
  async getProducts(params: ListParams & { categoryId?: number; includeInactive?: boolean; lowStock?: boolean } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'products', Product>>>(withQuery(API_ENDPOINTS.products.list, params));
    return res.data;
  },

  /** Shop front: one entry per product family, each with its variants. */
  async getProductGroups(params: ListParams & { categoryId?: number } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'groups', ProductGroup>>>(withQuery(API_ENDPOINTS.products.groups, params));
    return res.data;
  },

  /** Shop front "ຂາຍດີ": the families that sold the most lately, best first. */
  async getBestSellers(limit = 10) {
    const res = await useApiClient()<ApiResponse<{ groups: RankedProductGroup[] }>>(withQuery(API_ENDPOINTS.products.bestSellers, { limit }));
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
