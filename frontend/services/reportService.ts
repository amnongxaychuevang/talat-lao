const API_BASE_URL = 'http://localhost:4000/api/reports';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export const reportService = {
  async getSales() {
    const response = await $fetch(`${API_BASE_URL}/sales`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getStock() {
    const response = await $fetch(`${API_BASE_URL}/stock`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getExpenses() {
    const response = await $fetch(`${API_BASE_URL}/expenses`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getProfitLoss() {
    const response = await $fetch(`${API_BASE_URL}/profit-loss`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getTopProducts() {
    const response = await $fetch(`${API_BASE_URL}/top-products`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  },

  async getCustomers() {
    const response = await $fetch(`${API_BASE_URL}/customers`, {
      method: 'GET',
      headers: getHeaders()
    });
    return response as any;
  }
};
