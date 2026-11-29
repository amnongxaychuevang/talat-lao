import { useApiClient } from './apiClient';
import { API_ENDPOINTS } from './endpoints';
import type { ApiResponse } from './types';
import type { Account, ProfileInput, RegisterInput, SessionUser, ShopSummary } from '../../domain/models/User';
import { getErrorMessage } from '../../utils/errors';

export interface Session {
  token: string;
  refreshToken: string;
  user: SessionUser;
}

/** Password (or Google / Facebook) was right, and the account has two-step sign-in: send the code next. */
export interface TwoFactorStep {
  twoFactorRequired: true;
  challenge: string;
}

export type SignInReply = Session | TwoFactorStep;

export const needsTwoFactor = (r: SignInReply): r is TwoFactorStep => 'twoFactorRequired' in r;

// The only file that knows how sign-in talks to the server.
export const authRepository = {
  async login(username: string, password: string): Promise<SignInReply> {
    try {
      const res = await useApiClient()<ApiResponse<SignInReply>>(API_ENDPOINTS.auth.login, { method: 'POST', body: { username, password } });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Login failed'), { cause: error });
    }
  },

  async register(input: RegisterInput): Promise<Session> {
    try {
      const res = await useApiClient()<ApiResponse<Session>>(API_ENDPOINTS.auth.register, { method: 'POST', body: input });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not create the account'), { cause: error });
    }
  },

  /** Continue with Google: the ID token Google gave the browser; signs in or creates the account. */
  async google(credential: string): Promise<SignInReply> {
    try {
      const res = await useApiClient()<ApiResponse<SignInReply>>(API_ENDPOINTS.auth.google, { method: 'POST', body: { credential } });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Google sign-in failed'), { cause: error });
    }
  },

  /** Continue with Facebook: the user access token Facebook gave the browser; signs in or creates the account. */
  async facebook(accessToken: string): Promise<SignInReply> {
    try {
      const res = await useApiClient()<ApiResponse<SignInReply>>(API_ENDPOINTS.auth.facebook, { method: 'POST', body: { accessToken } });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Facebook sign-in failed'), { cause: error });
    }
  },

  /** Second step: the code from the authenticator app, or a recovery code. */
  async verifyTwoFactor(challenge: string, code: string): Promise<Session & { usedRecoveryCode?: boolean; recoveryCodesLeft?: number }> {
    try {
      const res = await useApiClient()<ApiResponse<Session & { usedRecoveryCode?: boolean; recoveryCodesLeft?: number }>>(API_ENDPOINTS.security.verify, { method: 'POST', body: { challenge, code } });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Wrong code'), { cause: error });
    }
  },

  async refresh(refreshToken: string): Promise<Session> {
    const res = await useApiClient()<ApiResponse<Session>>(API_ENDPOINTS.auth.refresh, { method: 'POST', body: { refreshToken } });
    if (!res.success) throw new Error('Failed to refresh session');
    return res.data;
  },

  /**
   * `token` is passed right after sign-in: the new cookie is not always readable yet
   * in the same tick, and a request without it would 401 and force a refresh.
   */
  async getMe(token?: string | null): Promise<{ user: Account; shops: ShopSummary[] }> {
    const res = await useApiClient()<ApiResponse<{ user: Account; shops?: ShopSummary[] }>>(API_ENDPOINTS.auth.me, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return { user: res.data.user, shops: res.data.shops ?? [] };
  },

  async updateMe(input: ProfileInput): Promise<Account> {
    try {
      const res = await useApiClient()<ApiResponse<{ user: Account }>>(API_ENDPOINTS.auth.me, { method: 'PUT', body: input });
      return res.data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not save'), { cause: error });
    }
  },

  /** Close the signed-in customer's account (typed username; password unless signed up with Google/Facebook). */
  async deleteAccount(confirm: string, password?: string): Promise<void> {
    try {
      await useApiClient()(API_ENDPOINTS.auth.deleteAccount, { method: 'POST', body: { confirm, password } });
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not close the account'), { cause: error });
    }
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      await useApiClient()(API_ENDPOINTS.auth.changePassword, { method: 'POST', body: { currentPassword, newPassword } });
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not change the password'), { cause: error });
    }
  },

  async forgotPassword(identifier: string): Promise<{ emailEnabled: boolean }> {
    try {
      const res = await useApiClient()<ApiResponse<{ emailEnabled: boolean }>>(API_ENDPOINTS.auth.forgotPassword, {
        method: 'POST',
        body: { identifier },
      });
      return res.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not send reset email'), { cause: error });
    }
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      await useApiClient()(API_ENDPOINTS.auth.resetPassword, { method: 'POST', body: { token, newPassword } });
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not reset password'), { cause: error });
    }
  },

  async logout(refreshToken?: string | null): Promise<void> {
    // Best effort: signing out locally must work even if this request fails.
    try {
      await useApiClient()(API_ENDPOINTS.auth.logout, { method: 'POST', body: refreshToken ? { refreshToken } : {} });
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status !== 401) {
        console.warn('Server logout request failed:', getErrorMessage(error));
      }
    }
  },
};
