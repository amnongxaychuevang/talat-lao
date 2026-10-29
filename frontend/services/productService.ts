import type { CreateProductDTO, UpdateProductNameDTO, UpdateProductPriceDTO } from '../../backend/src/viewmodels/ProductViewModel';

const API_BASE_URL = 'http://localhost:4000/api/products';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`
  };
};

export const productService = {
  async getAll() {
    const response = await $fetch(API_BASE_URL, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async create(data: CreateProductDTO) {
    const response = await $fetch(API_BASE_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: data
    });
    return response as any;
  },

  async update(id: number, data: Partial<CreateProductDTO>) {
    const response = await $fetch(`${API_BASE_URL}/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: data
    });
    return response as any;
  },

  async delete(id: number) {
    const response = await $fetch(`${API_BASE_URL}/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return response as any;
  }
};
