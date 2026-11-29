import crypto from 'crypto';
import type { FetchedComment } from '../../../domain/facebookComments';

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';
const OAUTH_DIALOG_BASE = 'https://www.facebook.com/v21.0/dialog/oauth';

export interface FacebookManagedPage {
  id: string;
  name: string;
  accessToken: string;
  category?: string;
}

export class FacebookGraphService {
  isOAuthConfigured(): boolean {
    return Boolean(process.env.FB_APP_ID?.trim() && process.env.FB_APP_SECRET?.trim());
  }

  getOAuthUrl(redirectUri: string, state: string): string {
    const appId = process.env.FB_APP_ID?.trim();
    if (!appId) throw new Error('FB_APP_ID is not configured');
    // Messenger replies need pages_messaging; reading comments (Live / posts) needs pages_read_engagement +
    // pages_read_user_content; answering them under the post needs pages_manage_engagement;
    // pages_manage_metadata subscribes the app to the page's webhooks.
    const scope =
      process.env.FB_OAUTH_SCOPES?.trim() ||
      'pages_show_list,pages_messaging,pages_manage_metadata,pages_read_engagement,pages_read_user_content,pages_manage_engagement';
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      state,
      scope,
      response_type: 'code',
    });
    return `${OAUTH_DIALOG_BASE}?${params.toString()}`;
  }

  async exchangeCodeForPages(code: string, redirectUri: string): Promise<FacebookManagedPage[]> {
    const appId = process.env.FB_APP_ID?.trim();
    const appSecret = process.env.FB_APP_SECRET?.trim();
    if (!appId || !appSecret) {
      throw new Error('FB_APP_ID and FB_APP_SECRET must be configured');
    }

    // 1. Exchange authorization code for short-lived user access token
    const tokenParams = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    });
    const tokenRes = await fetch(`${GRAPH_BASE}/oauth/access_token?${tokenParams.toString()}`);
    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      throw new Error(`Facebook OAuth token exchange failed: ${errText || tokenRes.status}`);
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    let userToken = tokenData.access_token;
    if (!userToken) throw new Error('Facebook did not return an access token');

    // 2. Upgrade to long-lived user token so returned Page Access Tokens do not expire
    const longParams = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: userToken,
    });
    const longRes = await fetch(`${GRAPH_BASE}/oauth/access_token?${longParams.toString()}`);
    if (longRes.ok) {
      const longData = (await longRes.json()) as { access_token?: string };
      if (longData.access_token) userToken = longData.access_token;
    }

    // 3. List Facebook Pages managed by this user
    const pagesParams = new URLSearchParams({
      fields: 'id,name,access_token,category',
      access_token: userToken,
    });
    const pagesRes = await fetch(`${GRAPH_BASE}/me/accounts?${pagesParams.toString()}`);
    if (!pagesRes.ok) {
      const errText = await pagesRes.text().catch(() => '');
      throw new Error(`Failed to load Facebook Pages: ${errText || pagesRes.status}`);
    }
    const pagesData = (await pagesRes.json()) as {
      data?: Array<{ id?: string; name?: string; access_token?: string; category?: string }>;
    };

    return (pagesData.data || [])
      .filter((p) => p.id && p.name && p.access_token)
      .map((p) => ({
        id: String(p.id),
        name: String(p.name),
        accessToken: String(p.access_token),
        category: p.category,
      }));
  }

  verifyWebhookSignature(rawBody: Buffer | string | undefined, signatureHeader: string | undefined): boolean {
    const secret = process.env.FB_APP_SECRET?.trim();
    // Without the app secret nobody can prove a webhook came from Meta: in production refuse it
    // (a forged "CF" comment would place orders and reserve stock). Local development may test unsigned.
    if (!secret) return process.env.NODE_ENV !== 'production';
    if (!rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
    const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    try {
      return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  async sendTypingIndicator(pageAccessToken: string, recipientPsid: string) {
    await fetch(`${GRAPH_BASE}/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: { id: recipientPsid },
        sender_action: 'typing_on',
      }),
    }).catch(() => {});
  }

  async sendMessengerText(pageAccessToken: string, recipientPsid: string, text: string) {
    const res = await fetch(`${GRAPH_BASE}/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_type: 'RESPONSE',
        recipient: { id: recipientPsid },
        message: { text: text.slice(0, 1900) },
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      console.error('Facebook sendMessengerText failed:', res.status, msg);
    }
  }

  /**
   * Top-level comments on the page's latest posts (Lives included), newest first per post.
   * Used by the comment poller: Facebook sends comment webhooks only to Live apps.
   */
  async recentComments(pageAccessToken: string, pageId: string, posts: number): Promise<FetchedComment[]> {
    const fields = 'id,comments.order(reverse_chronological).filter(toplevel).limit(25){id,created_time,message,from}';
    const url = `${GRAPH_BASE}/${encodeURIComponent(pageId)}/feed?fields=${encodeURIComponent(fields)}&limit=${posts}&access_token=${encodeURIComponent(pageAccessToken)}`;
    const res = await fetch(url);
    const body = (await res.json().catch(() => ({}))) as any;
    if (!res.ok || body?.error) throw new Error(`Facebook feed read failed: ${body?.error?.message ?? res.status}`);
    const out: FetchedComment[] = [];
    for (const post of body?.data ?? []) {
      for (const c of post?.comments?.data ?? []) {
        out.push({ id: String(c.id), message: c.message ?? null, createdTime: String(c.created_time), fromId: c.from?.id ?? null, fromName: c.from?.name ?? null });
      }
    }
    return out;
  }

  async replyToComment(pageAccessToken: string, commentId: string, message: string) {
    const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(commentId)}/comments?access_token=${encodeURIComponent(pageAccessToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message.slice(0, 1900) }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      console.error('Facebook replyToComment failed:', res.status, msg);
    }
  }

  async sendPrivateReply(pageAccessToken: string, pageId: string, commentId: string, text: string) {
    const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/messages?access_token=${encodeURIComponent(pageAccessToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: { comment_id: commentId },
        message: { text: text.slice(0, 1900) },
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      console.error('Facebook sendPrivateReply failed:', res.status, msg);
    }
  }

  async subscribePage(pageId: string, pageAccessToken: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(
        `${GRAPH_BASE}/${encodeURIComponent(pageId)}/subscribed_apps?subscribed_fields=messages,feed&access_token=${encodeURIComponent(pageAccessToken)}`,
        { method: 'POST' },
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return { ok: false, error: body || `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error' };
    }
  }
}

export default new FacebookGraphService();
