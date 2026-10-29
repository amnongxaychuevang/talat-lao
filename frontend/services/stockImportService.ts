const API_BASE_URL = 'http://localhost:4000/api/stock-imports';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export interface CreateStockImportDTO {
  productId: number;
  qty: number;
  costPerUnit?: number;
  note?: string;
}

export const stockImportService = {
  async getAll() {
    const response = await $fetch(API_BASE_URL, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async create(data: CreateStockImportDTO) {
    const response = await $fetch(API_BASE_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: data
    });
    return response as any;
  },

  async approve(id: number) {
    const response = await $fetch(`${API_BASE_URL}/${id}/approve`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    return response as any;
  },

  async reject(id: number) {
    const response = await $fetch(`${API_BASE_URL}/${id}/reject`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    return response as any;
  }
};
