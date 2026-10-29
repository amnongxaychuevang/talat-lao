const API_BASE_URL = 'http://localhost:4000/api/customers';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export interface UpdateCustomerDTO {
    username?: string;
    phone?: string;
    address_detail?: string;
    default_province?: string;
    default_district?: string;
    default_sub_district?: string;
    zipcode?: string;
    password?: string;
}

export const customerService = {
  async getAll() {
    const response = await $fetch(API_BASE_URL, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async update(id: number, data: UpdateCustomerDTO) {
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
