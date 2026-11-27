import { fail } from '../../domain/errors';
import type { FacebookProfile, IFacebookIdentity } from '../../domain/interfaces/IFacebookIdentity';

const GRAPH_ME_URL = 'https://graph.facebook.com/v20.0/me';
const GRAPH_DEBUG_URL = 'https://graph.facebook.com/v20.0/debug_token';

/**
 * Verifies a Facebook user access token via Facebook Graph API.
 * When FB_APP_SECRET is set, also checks debug_token so tokens from other apps are rejected.
 */
class FacebookIdentity implements IFacebookIdentity {
  private get appId() {
    return (process.env.FB_LOGIN_APP_ID || process.env.FB_APP_ID || '').trim();
  }

  private get appSecret() {
    return (process.env.FB_LOGIN_APP_ID ? (process.env.FB_LOGIN_APP_SECRET || '') : (process.env.FB_APP_SECRET || '')).trim();
  }

  isEnabled() {
    return !!this.appId;
  }

  async verify(accessToken: string): Promise<FacebookProfile> {
    if (!this.isEnabled()) throw fail('Facebook sign-in is not set up', 503);

    try {
      if (this.appSecret) {
        const appToken = `${this.appId}|${this.appSecret}`;
        const debugUrl = `${GRAPH_DEBUG_URL}?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(appToken)}`;
        const debugRes = await fetch(debugUrl, { signal: AbortSignal.timeout(8000) });
        if (!debugRes.ok) throw fail('Facebook sign-in failed', 401);
        const debugJson = await debugRes.json() as { data?: { is_valid?: boolean; app_id?: string } };
        if (!debugJson.data?.is_valid || debugJson.data.app_id !== this.appId) {
          throw fail('Facebook sign-in failed', 401);
        }
      }

      const meUrl = `${GRAPH_ME_URL}?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`;
      const res = await fetch(meUrl, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw fail('Facebook sign-in failed', 401);
      const info = await res.json() as { id?: string; name?: string; email?: string };
      if (!info.id) throw fail('Facebook sign-in failed', 401);

      return {
        facebookId: info.id,
        email: info.email ?? null,
        name: info.name ?? null,
      };
    } catch (error: any) {
      if (error?.statusCode) throw error;
      throw fail('Could not reach Facebook, please try again', 502);
    }
  }
}

export default new FacebookIdentity();
