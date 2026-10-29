import { defineStore } from 'pinia';
import type { Account, RegisterInput, Role, SessionUser } from '../../domain/models/User';
import { isStaff } from '../../domain/models/User';
import { authRepository, type Session } from '../../infrastructure/api/AuthRepository';
import { getErrorMessage } from '../../utils/errors';

// Cookie lifetimes outlive the 15-min JWT on purpose: the server decides validity,
// and an expired access token just makes the next request refresh it.
const ACCESS_MAX_AGE = 60 * 30;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as (SessionUser & Partial<Account>) | null,
    token: null as string | null,
    loading: false,
    error: null as string | null,
    // True once the session has been restored from cookies for this app load.
    initialized: false,
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
    role: (state): Role | null => state.user?.role ?? null,
    isStaff: (state) => isStaff(state.user?.role),
    isAdmin: (state) => state.user?.role === 'admin',
    isCustomer: (state) => state.user?.role === 'customer',
  },

  actions: {
    // Called once per app load by the auth.global middleware.
    async init() {
      this.initialized = true;
      this.token = useCookie<string>('auth_token').value ?? null;

      if (!this.token) {
        // The refresh response already carries the user, so no follow-up /auth/me.
        await this.refreshAccessToken();
        return;
      }
      try {
        await this.fetchUser();
      } catch {
        this.logout();
      }
    },

    applySession({ token, refreshToken, user }: Session) {
      this.token = token;
      this.user = user;
      this.initialized = true;
      useCookie('auth_token', { maxAge: ACCESS_MAX_AGE }).value = token;
      useCookie('refresh_token', { maxAge: REFRESH_MAX_AGE }).value = refreshToken;
    },

    async login(username: string, password: string) {
      this.loading = true;
      this.error = null;
      try {
        const session = await authRepository.login(username, password);
        this.applySession(session);
        await this.fetchUser();
        return session.user;
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    /** Customers sign themselves up and are signed in straight away. */
    async register(input: RegisterInput) {
      this.loading = true;
      this.error = null;
      try {
        const session = await authRepository.register(input);
        this.applySession(session);
        await this.fetchUser();
        return session.user;
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    // Exchanges the refresh-token cookie for a new access token. Returns false
    // (without throwing) when there is none or it was rejected: "not signed in".
    async refreshAccessToken(): Promise<boolean> {
      // Take the cookie refs before awaiting: during SSR the Nuxt context is gone after an await.
      const authCookie = useCookie<string | null>('auth_token', { maxAge: ACCESS_MAX_AGE });
      const refreshCookie = useCookie<string | null>('refresh_token', { maxAge: REFRESH_MAX_AGE });
      if (!refreshCookie.value) return false;

      try {
        const { token, refreshToken, user } = await authRepository.refresh(refreshCookie.value);
        this.token = token;
        this.user = user;
        authCookie.value = token;
        refreshCookie.value = refreshToken;
        return true;
      } catch (err) {
        console.warn('Refresh token invalid/expired:', err);
        this.user = null;
        this.token = null;
        authCookie.value = null;
        refreshCookie.value = null;
        return false;
      }
    },

    async fetchUser() {
      if (!this.token) return null;
      const nuxtApp = tryUseNuxtApp();
      this.loading = true;
      try {
        this.user = await authRepository.getMe(this.token);
        return this.user;
      } catch (err) {
        console.error('Failed to fetch user:', getErrorMessage(err));
        if (nuxtApp) nuxtApp.runWithContext(() => this.logout());
        else this.logout();
      } finally {
        this.loading = false;
      }
    },

    logout() {
      // Revoke the refresh token server-side (best effort, fire-and-forget).
      void authRepository.logout(useCookie<string>('refresh_token').value);
      this.user = null;
      this.token = null;
      useCookie('auth_token').value = null;
      useCookie('refresh_token').value = null;
    },
  },
});

/** Where each role lands after signing in. */
export function homeFor(role: Role | null | undefined) {
  if (role === 'pack_team') return '/admin/pack';
  if (role === 'admin' || role === 'employee') return '/admin';
  return '/';
}
