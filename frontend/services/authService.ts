import type { RegisterDTO, LoginDTO } from '../../backend/src/viewmodels/AuthViewModel';

// Assuming we run the Nuxt dev server alongside the backend dev server
const API_BASE_URL = 'http://localhost:4000/api/auth';

export const authService = {
  async register(data: RegisterDTO) {
    const response = await $fetch(`${API_BASE_URL}/register`, {
      method: 'POST',
      body: data
    });
    return response as any;
  },

  async login(data: LoginDTO) {
    const response = await $fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      body: data
    });
    return response as any;
  },

  async getProfile() {
    const token = useCookie('auth_token').value;
    const response = await $fetch(`${API_BASE_URL}/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    return response as any;
  },

  async updateProfile(data: any) {
    const token = useCookie('auth_token').value;
    const response = await $fetch(`${API_BASE_URL}/me`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: data
    });
    return response as any;
  }
};
