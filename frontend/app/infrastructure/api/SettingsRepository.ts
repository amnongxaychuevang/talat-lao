import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { Banner } from '../../domain/models/Banner';
import type { ReadinessCheck, InfoPage, InfoPageInput, InfoPageLink, PaymentSetting, PaymentSettingInput, ShopProfile, ShopProfileInput } from '../../domain/models/Settings';

type PaymentResponse = ApiResponse<{ payment: PaymentSetting }>;
type ShopResponse = ApiResponse<{ shop: ShopProfile }>;

// Shop settings; payment details are public so guests know where to transfer.
export const settingsRepository = {
  /** Public: banners showing now, in order. */
  async getBanners() {
    const res = await useApiClient()<ApiResponse<{ banners: Banner[] }>>(API_ENDPOINTS.banners.showing);
    return res.data.banners;
  },

  /** Admin: every banner. */
  async getAllBanners() {
    const res = await useApiClient()<ApiResponse<{ banners: Banner[] }>>(API_ENDPOINTS.banners.all);
    return res.data.banners;
  },

  /** Picture + fields as form data. */
  async createBanner(form: FormData) {
    const res = await useApiClient()<ApiResponse<{ banner: Banner }>>(API_ENDPOINTS.banners.showing, { method: 'POST', body: form });
    return res.data.banner;
  },

  async updateBanner(bannerId: number, form: FormData) {
    const res = await useApiClient()<ApiResponse<{ banner: Banner }>>(path(API_ENDPOINTS.banners.detail, { id: bannerId }), { method: 'PUT', body: form });
    return res.data.banner;
  },

  async deleteBanner(bannerId: number) {
    await useApiClient()(path(API_ENDPOINTS.banners.detail, { id: bannerId }), { method: 'DELETE' });
  },

  /** Published information pages, for the footer. */
  async getPageLinks() {
    const res = await useApiClient()<ApiResponse<{ pages: InfoPageLink[] }>>(API_ENDPOINTS.settings.pages);
    return res.data.pages;
  },

  /** Admin: every page, written or not. */
  async getAllPages() {
    const res = await useApiClient()<ApiResponse<{ pages: InfoPage[] }>>(`${API_ENDPOINTS.settings.pages}?all=1`);
    return res.data.pages;
  },

  async getPage(slug: string) {
    const res = await useApiClient()<ApiResponse<{ page: InfoPage }>>(path(API_ENDPOINTS.settings.page, { slug }));
    return res.data.page;
  },

  async updatePage(slug: string, input: InfoPageInput) {
    const res = await useApiClient()<ApiResponse<{ page: InfoPage }>>(path(API_ENDPOINTS.settings.page, { slug }), { method: 'PUT', body: input });
    return res.data.page;
  },

  /** Public: name, logo and contact shown on every page. */
  async getShop() {
    const res = await useApiClient()<ShopResponse>(API_ENDPOINTS.settings.shop);
    return res.data.shop;
  },

  async updateShop(input: ShopProfileInput) {
    const res = await useApiClient()<ShopResponse>(API_ENDPOINTS.settings.shop, { method: 'PUT', body: input });
    return res.data.shop;
  },

  /** Admin: what is still missing before the shop opens. */
  async getReadiness() {
    const res = await useApiClient()<ApiResponse<{ checks: ReadinessCheck[] }>>(API_ENDPOINTS.settings.readiness);
    return res.data.checks;
  },

  /** Admin: send a test e-mail (checks the server's SMTP settings). */
  async sendTestEmail(to: string) {
    await useApiClient()(API_ENDPOINTS.settings.testEmail, { method: 'POST', body: { to } });
  },

  async uploadShopLogo(file: File) {
    const form = new FormData();
    form.append('image', file);
    const res = await useApiClient()<ShopResponse>(API_ENDPOINTS.settings.shopLogo, { method: 'POST', body: form });
    return res.data.shop;
  },

  async removeShopLogo() {
    const res = await useApiClient()<ShopResponse>(API_ENDPOINTS.settings.shopLogo, { method: 'DELETE' });
    return res.data.shop;
  },

  async getPayment(opts?: { shopId?: number; own?: boolean }) {
    const res = await useApiClient()<PaymentResponse>(
      withQuery(API_ENDPOINTS.settings.payment, { shopId: opts?.shopId, own: opts?.own ? '1' : undefined }),
    );
    return res.data.payment;
  },

  async updatePayment(input: PaymentSettingInput) {
    const res = await useApiClient()<PaymentResponse>(API_ENDPOINTS.settings.payment, { method: 'PUT', body: input });
    return res.data.payment;
  },

  async uploadPaymentQr(file: File) {
    const form = new FormData();
    form.append('image', file);
    const res = await useApiClient()<PaymentResponse>(API_ENDPOINTS.settings.paymentQr, { method: 'POST', body: form });
    return res.data.payment;
  },

  async removePaymentQr() {
    const res = await useApiClient()<PaymentResponse>(API_ENDPOINTS.settings.paymentQr, { method: 'DELETE' });
    return res.data.payment;
  },
};
