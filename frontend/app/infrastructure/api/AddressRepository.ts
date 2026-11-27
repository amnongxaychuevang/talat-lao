import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path } from './endpoints';
import type { ApiResponse } from './types';
import type { SavedAddress, SavedAddressInput } from '../../domain/models/Address';

// The signed-in customer's extra addresses (the main one is on the profile).
export const addressRepository = {
  async list() {
    const res = await useApiClient()<ApiResponse<{ addresses: SavedAddress[] }>>(API_ENDPOINTS.addresses.list);
    return res.data.addresses;
  },

  async create(input: SavedAddressInput) {
    const res = await useApiClient()<ApiResponse<{ address: SavedAddress }>>(API_ENDPOINTS.addresses.list, { method: 'POST', body: input });
    return res.data.address;
  },

  async update(addressId: number, input: SavedAddressInput) {
    const res = await useApiClient()<ApiResponse<{ address: SavedAddress }>>(path(API_ENDPOINTS.addresses.detail, { id: addressId }), { method: 'PUT', body: input });
    return res.data.address;
  },

  async remove(addressId: number) {
    await useApiClient()(path(API_ENDPOINTS.addresses.detail, { id: addressId }), { method: 'DELETE' });
  },
};
