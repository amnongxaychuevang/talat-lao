import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { authService } from '../services/authService';
import type { RegisterDTO, LoginDTO, UserResponseViewModel } from '../../backend/src/viewmodels/AuthViewModel';

export const useAuth = () => {
  const router = useRouter();
  
  // State
  const isLoading = ref(false);
  const error = ref<string | null>(null);
  const currentUser = ref<UserResponseViewModel | null>(null);

  // You can use Nuxt's useCookie for persisting the token
  const tokenCookie = useCookie('auth_token', { maxAge: 60 * 60 * 24 * 7 }); // 7 days

  const handleRegister = async (form: RegisterDTO) => {
    isLoading.value = true;
    error.value = null;
    try {
      const response = await authService.register(form);
      if (response.success) {
        alert('สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ');
        router.push('/login');
      }
    } catch (e: any) {
      error.value = e.data?.message || e.message || 'เกิดข้อผิดพลาดในการสมัครสมาชิก';
      alert(error.value);
    } finally {
      isLoading.value = false;
    }
  };

  const handleLogin = async (form: LoginDTO) => {
    isLoading.value = true;
    error.value = null;
    try {
      const response = await authService.login(form);
      if (response.success && response.data) {
        // Save token
        tokenCookie.value = response.data.token;
        currentUser.value = response.data;
        
        // Redirect based on role
        if (['admin', 'employee', 'pack_team'].includes(response.data.role)) {
          router.push('/backoffice');
        } else {
          router.push('/');
        }
      }
    } catch (e: any) {
      error.value = e.data?.message || e.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
      alert(error.value);
    } finally {
      isLoading.value = false;
    }
  };

  const isAuthenticated = computed(() => !!tokenCookie.value);

  const checkAuth = () => {
    if (tokenCookie.value && !currentUser.value) {
      try {
        const payload = JSON.parse(atob((tokenCookie.value as string).split('.')[1] || ''));
        currentUser.value = {
          id: payload.userId,
          username: payload.username,
          role: payload.role,
          // token might not have full details, but enough for UI
        } as any;
      } catch (e) {
        tokenCookie.value = null;
      }
    }
  };

  const logout = () => {
    tokenCookie.value = null;
    currentUser.value = null;
    router.push('/login');
  };

  return {
    isLoading,
    error,
    currentUser,
    isAuthenticated,
    checkAuth,
    handleRegister,
    handleLogin,
    logout
  };
};
