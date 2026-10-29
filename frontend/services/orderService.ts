import type { CreateOrderDTO } from '../../backend/src/viewmodels/OrderViewModel';

const API_BASE_URL = 'http://localhost:4000/api/orders';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`
  };
};

export const orderService = {
  async create(data: CreateOrderDTO) {
    const response = await $fetch(API_BASE_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: data
    });
    return response as any;
  },

  async createPOS(data: any) {
    const response = await $fetch(`${API_BASE_URL}/pos`, {
      method: 'POST',
      headers: getHeaders(),
      body: data
    });
    return response as any;
  },

  async getMyOrders() {
    const response = await $fetch(`${API_BASE_URL}/my`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getAllOrders() {
    const response = await $fetch(`${API_BASE_URL}/all`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getById(id: number) {
    const response = await $fetch(`${API_BASE_URL}/${id}`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async updateStatus(id: number, status: string, trackingNo?: string) {
    const response = await $fetch(`${API_BASE_URL}/${id}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: { status, trackingNo }
    });
    return response as any;
  }
};
