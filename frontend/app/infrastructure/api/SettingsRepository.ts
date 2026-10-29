import { useApiClient } from './apiClient';
import { API_ENDPOINTS } from './endpoints';
import type { ApiResponse } from './types';
import type { PaymentSetting, PaymentSettingInput } from '../../domain/models/Settings';

type PaymentResponse = ApiResponse<{ payment: PaymentSetting }>;

// Shop settings; payment details are public so guests know where to transfer.
export const settingsRepository = {
  async getPayment() {
    const res = await useApiClient()<PaymentResponse>(API_ENDPOINTS.settings.payment);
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
