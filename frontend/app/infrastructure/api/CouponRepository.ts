import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path } from './endpoints';
import type { ApiResponse } from './types';
import type { Coupon, CouponCheck, CouponInput } from '../../domain/models/Coupon';
import type { CartLine } from '../../domain/models/Order';

// Discount codes: the admin's list, and the checkout's "what does this code give".
export const couponRepository = {
  async getCoupons() {
    const res = await useApiClient()<ApiResponse<{ coupons: Coupon[] }>>(API_ENDPOINTS.coupons.list);
    return res.data.coupons;
  },

  async createCoupon(input: CouponInput) {
    const res = await useApiClient()<ApiResponse<{ coupon: Coupon }>>(API_ENDPOINTS.coupons.list, { method: 'POST', body: input });
    return res.data.coupon;
  },

  async updateCoupon(couponId: number, input: CouponInput) {
    const res = await useApiClient()<ApiResponse<{ coupon: Coupon }>>(path(API_ENDPOINTS.coupons.detail, { id: couponId }), { method: 'PUT', body: input });
    return res.data.coupon;
  },

  /** Priced by the server for this cart and buyer; nothing is reserved. */
  /** `phone`: a guest's number, for per-buyer and first-order limits. */
  async checkCoupon(code: string, items: CartLine[], phone?: string) {
    const res = await useApiClient()<ApiResponse<CouponCheck>>(API_ENDPOINTS.coupons.check, { method: 'POST', body: { code, items, phone: phone || undefined } });
    return res.data;
  },
};
