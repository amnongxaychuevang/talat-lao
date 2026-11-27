import { useApiClient } from './apiClient';
import { API_ENDPOINTS } from './endpoints';
import type { ApiResponse } from './types';

export interface FacebookSettings {
  fbPageId: string;
  fbPageName: string;
  hasToken: boolean;
  aiAutoReply: boolean;
  aiPromptNote: string;
  geminiConfigured: boolean;
  oauthConfigured: boolean;
  verifyToken: string;
}

export interface FacebookPageChoice {
  id: string;
  name: string;
  category?: string;
}

export interface UpdateFacebookSettingsInput {
  fbPageId?: string;
  fbPageName?: string;
  fbAccessToken?: string;
  aiAutoReply?: boolean;
  aiPromptNote?: string;
}

export const facebookRepository = {
  async getSettings(): Promise<FacebookSettings> {
    const res = await useApiClient()<ApiResponse<{ settings: FacebookSettings }>>(
      API_ENDPOINTS.facebook.settings,
    );
    return res.data.settings;
  },

  async updateSettings(input: UpdateFacebookSettingsInput): Promise<{
    settings: FacebookSettings;
    subscribed: { ok: boolean; error?: string } | null;
  }> {
    const res = await useApiClient()<
      ApiResponse<{ settings: FacebookSettings; subscribed: { ok: boolean; error?: string } | null }>
    >(API_ENDPOINTS.facebook.settings, { method: 'PUT', body: input });
    return res.data;
  },

  async getOAuthUrl(redirectUri: string): Promise<string> {
    const res = await useApiClient()<ApiResponse<{ url: string }>>(
      `${API_ENDPOINTS.facebook.oauthUrl}?redirectUri=${encodeURIComponent(redirectUri)}`,
    );
    return res.data.url;
  },

  async exchangeOAuthPages(code: string, redirectUri: string, state: string): Promise<{
    connectSessionId: string;
    pages: FacebookPageChoice[];
  }> {
    const res = await useApiClient()<
      ApiResponse<{ connectSessionId: string; pages: FacebookPageChoice[] }>
    >(API_ENDPOINTS.facebook.oauthPages, {
      method: 'POST',
      body: { code, redirectUri, state },
    });
    return res.data;
  },

  async connectOAuthPage(connectSessionId: string, pageId: string): Promise<{
    settings: FacebookSettings;
    subscribed: { ok: boolean; error?: string } | null;
  }> {
    const res = await useApiClient()<
      ApiResponse<{ settings: FacebookSettings; subscribed: { ok: boolean; error?: string } | null }>
    >(API_ENDPOINTS.facebook.oauthConnect, {
      method: 'POST',
      body: { connectSessionId, pageId },
    });
    return res.data;
  },

  async disconnectPage(): Promise<FacebookSettings> {
    const res = await useApiClient()<ApiResponse<{ settings: FacebookSettings }>>(
      API_ENDPOINTS.facebook.disconnect,
      { method: 'POST' },
    );
    return res.data.settings;
  },

  async testReply(message: string, channel: 'messenger' | 'comment' = 'messenger'): Promise<string> {
    const res = await useApiClient()<ApiResponse<{ reply: string }>>(
      API_ENDPOINTS.facebook.testReply,
      { method: 'POST', body: { message, channel } },
    );
    return res.data.reply;
  },
};
