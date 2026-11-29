import { defineStore } from 'pinia';
import type { Account, RegisterInput, Role, SessionUser, ShopSummary } from '../../domain/models/User';
import { isStaff } from '../../domain/models/User';
import { authRepository, type Session, needsTwoFactor, type SignInReply } from '../../infrastructure/api/AuthRepository';
import { shopRepository, type RegisterShopInput } from '../../infrastructure/api/ShopRepository';
import { getErrorMessage } from '../../utils/errors';

// Cookie lifetimes outlive the 15-min JWT on purpose: the server decides validity,
// and an expired access token just makes the next request refresh it.
const ACCESS_MAX_AGE = 60 * 30;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as (SessionUser & Partial<Account>) | null,
    shops: [] as ShopSummary[],
    activeShopId: null as number | null,
    inspectingShop: null as ShopSummary | null,
    token: null as string | null,
    loading: false,
    error: null as string | null,
    // True once the session has been restored from cookies for this app load.
    initialized: false,
    // Two-step sign-in: the first step passed, the code from the app is still to come.
    twoFactor: null as { challenge: string; rememberMe: boolean } | null,
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
    role: (state): Role | null => state.user?.role ?? null,
    activeShop: (state): ShopSummary | null => {
      if (state.inspectingShop && state.inspectingShop.shopId === state.activeShopId) {
        return state.inspectingShop;
      }
      if (!state.shops.length) return null;
      return state.shops.find((s) => s.shopId === state.activeShopId) ?? state.shops[0] ?? null;
    },
    isSupportingShop: (state): boolean => state.user?.role === 'admin' && !!state.activeShopId,
    effectiveRole(): Role | null {
      if (this.user?.role === 'admin') return 'admin';
      const shopRole = this.activeShop?.memberRole;
      if (shopRole === 'owner' || shopRole === 'manager') return 'admin';
      if (shopRole === 'staff') return 'employee';
      if (shopRole === 'pack_team') return 'pack_team';
      return this.user?.role ?? null;
    },
    isStaff(): boolean {
      return isStaff(this.effectiveRole);
    },
    isAdmin(): boolean {
      return this.effectiveRole === 'admin';
    },
    isPlatformAdmin: (state) => state.user?.role === 'admin',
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

    applySession({ token, refreshToken, user }: Session, rememberMe = true) {
      this.token = token;
      this.user = user;
      this.initialized = true;
      useCookie('auth_token', rememberMe ? { maxAge: ACCESS_MAX_AGE } : undefined).value = token;
      useCookie('refresh_token', rememberMe ? { maxAge: REFRESH_MAX_AGE } : undefined).value = refreshToken;
    },

    async login(username: string, password: string, rememberMe = true) {
      this.loading = true;
      this.error = null;
      try {
        const reply = await authRepository.login(username, password);
        return await this.afterFirstStep(reply, rememberMe);
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    /** Continue with Google: an existing customer signs in, a new one is created on the spot. */
    async googleSignIn(credential: string) {
      this.loading = true;
      this.error = null;
      try {
        return await this.afterFirstStep(await authRepository.google(credential));
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    /** Continue with Facebook: an existing customer signs in, a new one is created on the spot. */
    async facebookSignIn(accessToken: string) {
      this.loading = true;
      this.error = null;
      try {
        return await this.afterFirstStep(await authRepository.facebook(accessToken));
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    /**
     * After the password / Google / Facebook step: signed in (returns the user), or the account has
     * two-step sign-in and the page must ask for the code (returns null, twoFactor is set).
     */
    async afterFirstStep(reply: SignInReply, rememberMe = true) {
      if (needsTwoFactor(reply)) {
        this.twoFactor = { challenge: reply.challenge, rememberMe };
        return null;
      }
      this.twoFactor = null;
      this.applySession(reply, rememberMe);
      await this.fetchUser();
      return reply.user;
    },

    /** Second step: the code from the app (or a recovery code). */
    async verifyTwoFactor(code: string) {
      if (!this.twoFactor) throw new Error('Start signing in again');
      this.loading = true;
      this.error = null;
      try {
        const session = await authRepository.verifyTwoFactor(this.twoFactor.challenge, code.trim());
        this.applySession(session, this.twoFactor.rememberMe);
        // twoFactor stays set until the page has moved on (TwoFactorStep clears it after its done event),
        // otherwise the step would disappear before it can tell the page where to go.
        await this.fetchUser();
        return { user: session.user, usedRecoveryCode: !!session.usedRecoveryCode, recoveryCodesLeft: session.recoveryCodesLeft ?? null };
      } catch (err) {
        this.error = getErrorMessage(err);
        throw err;
      } finally {
        this.loading = false;
      }
    },

    cancelTwoFactor() {
      this.twoFactor = null;
      this.error = null;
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
      const activeShopCookie = useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE });
      if (!refreshCookie.value) return false;

      try {
        const { token, refreshToken, user } = await authRepository.refresh(refreshCookie.value);
        this.token = token;
        this.user = user;
        authCookie.value = token;
        refreshCookie.value = refreshToken;
        // Restore shop memberships & effectiveRole too (refresh payload only carries basic user).
        try {
          const me = await authRepository.getMe(token);
          this.user = me.user;
          this.applyShops(me.shops, activeShopCookie);
        } catch {
          // Non-fatal: basic user session is still valid.
        }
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

    applyShops(shops: ShopSummary[], cookie?: { value: string | null }) {
      this.shops = shops;
      const shopCookie = cookie ?? useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE });
      const saved = shopCookie.value ? Number(shopCookie.value) : null;
      const valid = saved && shops.some((s) => s.shopId === saved);
      this.activeShopId = valid ? saved : (shops[0]?.shopId ?? null);
      if (this.activeShopId) shopCookie.value = String(this.activeShopId);
      else shopCookie.value = null;
    },

    setActiveShop(shopId: number) {
      this.activeShopId = shopId;
      useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE }).value = String(shopId);
    },

    enterShopSupport(shop: ShopSummary) {
      this.inspectingShop = shop;
      this.activeShopId = shop.shopId;
      useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE }).value = String(shop.shopId);
    },

    exitShopSupport() {
      this.inspectingShop = null;
      this.activeShopId = null;
      useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE }).value = null;
    },

    async registerShop(input: RegisterShopInput) {
      const shop = await shopRepository.register(input);
      await this.fetchUser();
      this.setActiveShop(shop.shopId);
      return shop;
    },

    async fetchUser() {
      if (!this.token) return null;
      const nuxtApp = tryUseNuxtApp();
      const activeShopCookie = nuxtApp
        ? await nuxtApp.runWithContext(() => useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE }))
        : useCookie<string | null>('active_shop_id', { maxAge: REFRESH_MAX_AGE });
      const getMe = () => (nuxtApp ? nuxtApp.runWithContext(() => authRepository.getMe(this.token!)) : authRepository.getMe(this.token!));
      this.loading = true;
      try {
        const me = await getMe();
        this.user = me.user;
        this.applyShops(me.shops, activeShopCookie);
        return this.user;
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          const refreshed = nuxtApp
            ? await nuxtApp.runWithContext(() => this.refreshAccessToken())
            : await this.refreshAccessToken();
          if (refreshed) {
            try {
              const me = await getMe();
              this.user = me.user;
              this.applyShops(me.shops, activeShopCookie);
              return this.user;
            } catch {
              // Fall through to local sign-out
            }
          }
          if (nuxtApp) nuxtApp.runWithContext(() => this.logout(false));
          else this.logout(false);
          return null;
        }
        console.error('Failed to fetch user:', getErrorMessage(err));
        if (nuxtApp) nuxtApp.runWithContext(() => this.logout(false));
        else this.logout(false);
        return null;
      } finally {
        this.loading = false;
      }
    },

    logout(notifyServer = true) {
      // Revoke the refresh token server-side (best effort, fire-and-forget).
      const refreshToken = useCookie<string>('refresh_token').value;
      if (notifyServer && (this.token || refreshToken)) {
        void authRepository.logout(refreshToken);
      }
      this.user = null;
      this.shops = [];
      this.activeShopId = null;
      this.token = null;
      useCookie('auth_token').value = null;
      useCookie('refresh_token').value = null;
      useCookie('active_shop_id').value = null;
    },
  },
});

/** Where each role lands after signing in. */
export function homeFor(role: Role | null | undefined) {
  if (role === 'pack_team') return '/admin/pack';
  if (role === 'admin' || role === 'employee') return '/admin';
  return '/';
}
