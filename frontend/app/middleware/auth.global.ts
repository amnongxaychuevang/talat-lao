import { useAuthStore, homeFor } from '../application/stores/auth';
import { rolesForPath, canOpen, firstAllowedAdminPath, isPlatformOnlyPath, isShopOnlyPath } from '../components/layout/adminNav';

// The shop is public; /account needs a customer; /admin needs staff, and each
// back office page only the roles listed for it in adminNav.
export default defineNuxtRouteMiddleware(async (to) => {
  const authStore = useAuthStore();

  // On first load (or a full page refresh) restore the session from cookies,
  // refreshing an expired access token if needed, before any route checks.
  if (!authStore.initialized) {
    await authStore.init();
  }

  const role = authStore.effectiveRole;
  const accountRole = authStore.role;
  if (to.path === '/admin/login') {
    return navigateTo(authStore.isAuthenticated ? homeFor(role) : '/login');
  }
  const inAdmin = to.path === '/admin' || to.path.startsWith('/admin/');
  const inAccount = to.path.startsWith('/account');

  if (!authStore.isAuthenticated) {
    if (inAdmin || inAccount || to.path === '/sell' || to.path.startsWith('/invoice/')) {
      return navigateTo({ path: '/login', query: { redirect: to.fullPath } }, { replace: true });
    }
    return;
  }

  // Signed in: the login and register pages have nothing more to offer.
  if (to.path === '/login' || to.path === '/register') return navigateTo(homeFor(role));

  if (inAccount && accountRole !== 'customer') return navigateTo(homeFor(role));

  if (inAdmin) {
    if (!authStore.isStaff) return navigateTo('/');
    if (isPlatformOnlyPath(to.path) && !authStore.isPlatformAdmin) {
      return navigateTo('/admin');
    }
    if (isShopOnlyPath(to.path, to.fullPath) && authStore.isPlatformAdmin && !authStore.isSupportingShop) {
      return navigateTo('/admin');
    }
    const roles = rolesForPath(to.path);
    if (roles && !canOpen(role, roles)) {
      const home = firstAllowedAdminPath(role);
      return navigateTo(home && home !== to.path ? home : '/');
    }
  }
});
