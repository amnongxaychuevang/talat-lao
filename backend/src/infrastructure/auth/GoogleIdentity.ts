import { fail } from '../../domain/errors';
import type { GoogleProfile, IGoogleIdentity } from '../../domain/interfaces/IGoogleIdentity';

const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

// Google checks the token's signature for us at its tokeninfo endpoint; we then check that it was
// made for this shop (aud/azp = our client id), by Google and is not expired.
class GoogleIdentity implements IGoogleIdentity {
  private get clientId() {
    return (process.env.GOOGLE_CLIENT_ID || '').trim();
  }

  isEnabled() {
    return !!this.clientId;
  }

  async verify(credential: string): Promise<GoogleProfile> {
    if (!this.isEnabled()) throw fail('Google sign-in is not set up', 503);
    const isJwt = credential.split('.').length === 3;
    const param = isJwt ? 'id_token' : 'access_token';
    let info: Record<string, string>;
    try {
      const res = await fetch(`${TOKENINFO_URL}?${param}=${encodeURIComponent(credential)}`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw fail('Google sign-in failed', 401);
      info = await res.json() as Record<string, string>;
    } catch (error: any) {
      if (error?.statusCode) throw error;
      throw fail('Could not reach Google, please try again', 502);
    }

    if (isJwt) {
      const expired = !info.exp || Number(info.exp) * 1000 < Date.now();
      if (info.aud !== this.clientId || !ISSUERS.has(info.iss ?? '') || expired || !info.sub) {
        throw fail('Google sign-in failed', 401);
      }
      return {
        googleId: info.sub,
        email: info.email ?? null,
        emailVerified: info.email_verified === 'true',
        name: info.name ?? null,
      };
    }

    const validClient = info.aud === this.clientId || info.azp === this.clientId;
    const validExpiry = (info.expires_in && Number(info.expires_in) > 0) || (info.exp && Number(info.exp) * 1000 > Date.now());
    if (!validClient || !validExpiry || !info.sub) {
      throw fail('Google sign-in failed', 401);
    }

    let userInfo: { email?: string; email_verified?: boolean; name?: string } | null = null;
    try {
      const uRes = await fetch(USERINFO_URL, {
        headers: { Authorization: `Bearer ${credential}` },
        signal: AbortSignal.timeout(8000),
      });
      if (uRes.ok) userInfo = await uRes.json() as { email?: string; email_verified?: boolean; name?: string };
    } catch {
      // Best-effort for display name; tokeninfo already gave us sub & email.
    }

    return {
      googleId: info.sub,
      email: userInfo?.email ?? info.email ?? null,
      emailVerified: userInfo?.email_verified ?? info.email_verified === 'true',
      name: userInfo?.name ?? info.name ?? null,
    };
  }
}

export default new GoogleIdentity();
