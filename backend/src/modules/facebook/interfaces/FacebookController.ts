import crypto from 'crypto';
import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, notFound } from '../../../domain/errors';
import { audit, requireShopId } from '../../../interfaces/controllers/http';
import geminiReply from '../application/GeminiReplyService';
import fbGraph, { type FacebookManagedPage } from '../application/FacebookGraphService';
import facebookLiveCf from '../application/FacebookLiveCfService';

interface OAuthPageSession {
  shopId: number;
  pages: Map<string, FacebookManagedPage>;
  expiresAt: number;
}

const oauthSessions = new Map<string, OAuthPageSession>();

function getStateSecret(): string {
  return process.env.FB_APP_SECRET?.trim() || process.env.JWT_SECRET?.trim() || 'fb_oauth_state_secret';
}

function signOAuthState(shopId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ shopId, exp: Date.now() + 10 * 60_000, n: crypto.randomBytes(6).toString('hex') }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getStateSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOAuthState(state: string, expectedShopId: number): boolean {
  const [payload, sig] = String(state || '').split('.');
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', getStateSecret()).update(payload).digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return false;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { shopId?: number; exp?: number };
    return parsed.shopId === expectedShopId && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function formatSettings(shop: {
  fbPageId: string | null;
  fbPageName: string | null;
  fbAccessToken: string | null;
  aiAutoReply: boolean;
  aiPromptNote: string | null;
}) {
  return {
    fbPageId: shop.fbPageId,
    fbPageName: shop.fbPageName,
    hasToken: Boolean(shop.fbAccessToken),
    aiAutoReply: shop.aiAutoReply,
    aiPromptNote: shop.aiPromptNote,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    oauthConfigured: fbGraph.isOAuthConfigured(),
    verifyToken: process.env.FB_VERIFY_TOKEN?.trim() || 'khaidee_fb_verify',
  };
}

export class FacebookController {
  /** GET /facebook/webhook — Meta verification challenge */
  verifyWebhook(req: any, res: any) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expected = process.env.FB_VERIFY_TOKEN?.trim() || 'khaidee_fb_verify';

    if (mode === 'subscribe' && token === expected) {
      return res.status(200).send(String(challenge || ''));
    }
    return res.sendStatus(403);
  }

  /** POST /facebook/webhook — Receives Messenger & Feed Comment events from Meta */
  async handleWebhook(req: any, res: any) {
    const signature = req.headers['x-hub-signature-256'] as string | undefined;
    if (!fbGraph.verifyWebhookSignature(req.rawBody ?? JSON.stringify(req.body), signature)) {
      console.warn('Facebook webhook signature verification failed');
      return res.sendStatus(403);
    }

    // Respond 200 immediately so Meta never retries due to timeout
    res.sendStatus(200);

    const body = req.body;
    console.log('Facebook webhook received:', body?.object, JSON.stringify(body?.entry || []).slice(0, 300));
    if (body?.object !== 'page' || !Array.isArray(body.entry)) return;

    for (const entry of body.entry) {
      const pageId = String(entry?.id || '').trim();
      if (!pageId) continue;

      void this.processPageEntry(pageId, entry).catch((err) => {
        console.error(`Facebook webhook processing error for page ${pageId}:`, err);
      });
    }
  }

  private async processPageEntry(pageId: string, entry: any) {
    const shop = await prisma.shop.findFirst({
      where: { fbPageId: pageId, deletedAt: null, isActive: true },
      select: { shopId: true, fbPageId: true, fbAccessToken: true, aiAutoReply: true },
    });
    if (!shop || !shop.aiAutoReply || !shop.fbAccessToken) {
      console.warn(`Facebook webhook ignored for page ${pageId}: shop=${shop?.shopId}, aiAutoReply=${shop?.aiAutoReply}, hasToken=${Boolean(shop?.fbAccessToken)}`);
      return;
    }

    // 1. Messenger messages
    if (Array.isArray(entry.messaging)) {
      for (const event of entry.messaging) {
        if (event?.message?.is_echo) continue;
        const senderPsid = String(event?.sender?.id || '');
        const text = String(event?.message?.text || '').trim();
        if (!senderPsid || senderPsid === pageId || !text) continue;

        void fbGraph.sendTypingIndicator(shop.fbAccessToken, senderPsid);
        const cfResult = await facebookLiveCf.tryHandleCf({
          shopId: shop.shopId,
          message: text,
          senderId: senderPsid,
          channel: 'messenger',
        });
        if (cfResult.matched) {
          await fbGraph.sendMessengerText(
            shop.fbAccessToken,
            senderPsid,
            cfResult.inboxReply || cfResult.commentReply || '',
          );
          continue;
        }

        const reply = await geminiReply.generateReply({
          shopId: shop.shopId,
          senderKey: `${shop.shopId}:${senderPsid}`,
          customerMessage: text,
          channel: 'messenger',
        });
        await fbGraph.sendMessengerText(shop.fbAccessToken, senderPsid, reply);
      }
    }

    // 2. Page post & Live video comments (feed changes)
    if (Array.isArray(entry.changes)) {
      for (const change of entry.changes) {
        const val = change?.value;
        if (change?.field !== 'feed' || val?.item !== 'comment' || val?.verb !== 'add') continue;
        const fromId = String(val?.from?.id || '');
        const fromName = String(val?.from?.name || '').trim() || null;
        const commentId = String(val?.comment_id || '');
        const message = String(val?.message || '').trim();
        if (!commentId || !message || fromId === pageId) continue;

        const cfResult = await facebookLiveCf.tryHandleCf({
          shopId: shop.shopId,
          message,
          senderId: fromId || commentId,
          senderName: fromName,
          channel: 'comment',
        });
        if (cfResult.matched) {
          if (cfResult.commentReply) {
            await fbGraph.replyToComment(shop.fbAccessToken, commentId, cfResult.commentReply);
          }
          if (cfResult.inboxReply) {
            await fbGraph.sendPrivateReply(shop.fbAccessToken, pageId, commentId, cfResult.inboxReply);
          }
          continue;
        }

        const reply = await geminiReply.generateReply({
          shopId: shop.shopId,
          senderKey: `${shop.shopId}:comment:${fromId || commentId}`,
          customerMessage: message,
          channel: 'comment',
          saveMemory: false,
        });
        await fbGraph.replyToComment(shop.fbAccessToken, commentId, reply);
        await fbGraph.sendPrivateReply(shop.fbAccessToken, pageId, commentId, reply);
      }
    }
  }

  /** GET /facebook/settings — Shop admin views their Facebook & Gemini AI config */
  async getSettings(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const shop = await prisma.shop.findUnique({
        where: { shopId },
        select: { shopId: true, name: true, fbPageId: true, fbPageName: true, fbAccessToken: true, aiAutoReply: true, aiPromptNote: true },
      });
      if (!shop) throw notFound('Shop not found');
      res.json({ success: true, data: { settings: formatSettings(shop) } });
    } catch (error) {
      next(error);
    }
  }

  /** PUT /facebook/settings — Shop admin updates Facebook Page & Gemini AI settings */
  async updateSettings(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const { fbPageId, fbPageName, fbAccessToken, aiAutoReply, aiPromptNote } = req.body;
      const data: any = {
        ...(fbPageId !== undefined ? { fbPageId: fbPageId?.trim() || null } : {}),
        ...(fbPageName !== undefined ? { fbPageName: fbPageName?.trim() || null } : {}),
        ...(aiAutoReply !== undefined ? { aiAutoReply: Boolean(aiAutoReply) } : {}),
        ...(aiPromptNote !== undefined ? { aiPromptNote: aiPromptNote?.trim() || null } : {}),
      };
      if (typeof fbAccessToken === 'string' && fbAccessToken.trim()) {
        data.fbAccessToken = fbAccessToken.trim();
      }

      const updated = await prisma.shop.update({
        where: { shopId },
        data,
        select: { shopId: true, fbPageId: true, fbPageName: true, fbAccessToken: true, aiAutoReply: true, aiPromptNote: true },
      });

      let subscribed: { ok: boolean; error?: string } | null = null;
      if (updated.fbPageId && updated.fbAccessToken) {
        subscribed = await fbGraph.subscribePage(updated.fbPageId, updated.fbAccessToken);
      }

      audit(req, 'update', 'shop_facebook', shopId, { fbPageId: updated.fbPageId, aiAutoReply: updated.aiAutoReply });
      res.json({
        success: true,
        data: {
          subscribed,
          settings: formatSettings(updated),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** GET /facebook/oauth/url — Generates Facebook 1-click OAuth URL for shop admin */
  getOAuthUrl(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      if (!fbGraph.isOAuthConfigured()) {
        throw fail('Facebook OAuth is not configured on the server (FB_APP_ID / FB_APP_SECRET)', 400);
      }
      const redirectUri = String(req.query?.redirectUri || '').trim();
      if (!redirectUri) throw fail('redirectUri is required', 400);
      const state = signOAuthState(shopId);
      const url = fbGraph.getOAuthUrl(redirectUri, state);
      res.json({ success: true, data: { url } });
    } catch (error) {
      next(error);
    }
  }

  /** POST /facebook/oauth/pages — Exchanges OAuth code for managed Facebook Pages */
  async exchangeOAuthPages(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const { code, redirectUri, state } = req.body;
      if (!verifyOAuthState(state, shopId)) {
        throw fail('Invalid or expired Facebook OAuth state', 400);
      }

      const pages = await fbGraph.exchangeCodeForPages(code, redirectUri);
      if (pages.length === 0) {
        throw fail('No Facebook Pages found on this Facebook account', 400);
      }

      // Clean expired sessions
      const now = Date.now();
      for (const [key, sess] of oauthSessions.entries()) {
        if (sess.expiresAt <= now) oauthSessions.delete(key);
      }

      const connectSessionId = crypto.randomBytes(16).toString('hex');
      oauthSessions.set(connectSessionId, {
        shopId,
        pages: new Map(pages.map((p) => [p.id, p])),
        expiresAt: now + 10 * 60_000,
      });

      res.json({
        success: true,
        data: {
          connectSessionId,
          pages: pages.map((p) => ({ id: p.id, name: p.name, category: p.category })),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** POST /facebook/oauth/connect — Connects selected Facebook Page to shop and subscribes webhook */
  async connectOAuthPage(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const { connectSessionId, pageId } = req.body;
      const session = oauthSessions.get(connectSessionId);
      if (!session || session.shopId !== shopId || session.expiresAt <= Date.now()) {
        oauthSessions.delete(connectSessionId);
        throw fail('Facebook page selection expired. Please try connecting again.', 400);
      }

      const page = session.pages.get(pageId);
      if (!page) throw fail('Selected Facebook Page was not found', 404);

      const updated = await prisma.shop.update({
        where: { shopId },
        data: {
          fbPageId: page.id,
          fbPageName: page.name,
          fbAccessToken: page.accessToken,
          aiAutoReply: true,
        },
        select: { shopId: true, fbPageId: true, fbPageName: true, fbAccessToken: true, aiAutoReply: true, aiPromptNote: true },
      });

      oauthSessions.delete(connectSessionId);
      const subscribed = await fbGraph.subscribePage(page.id, page.accessToken);
      audit(req, 'update', 'shop_facebook', shopId, { event: 'connect_oauth', fbPageId: page.id, fbPageName: page.name });

      res.json({
        success: true,
        data: {
          subscribed,
          settings: formatSettings(updated),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** POST /facebook/disconnect — Disconnects Facebook Page from shop */
  async disconnectPage(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const updated = await prisma.shop.update({
        where: { shopId },
        data: {
          fbPageId: null,
          fbPageName: null,
          fbAccessToken: null,
          aiAutoReply: false,
        },
        select: { shopId: true, fbPageId: true, fbPageName: true, fbAccessToken: true, aiAutoReply: true, aiPromptNote: true },
      });
      audit(req, 'update', 'shop_facebook', shopId, { event: 'disconnect' });
      res.json({ success: true, data: { settings: formatSettings(updated) } });
    } catch (error) {
      next(error);
    }
  }

  /** POST /facebook/test-reply — Shop admin tests Gemini AI or Live CF order creation using their shop's live catalog */
  async testReply(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const message = String(req.body?.message || '').trim();
      if (!message) throw fail('Please enter a sample customer message', 400);
      const channel = req.body?.channel === 'comment' ? 'comment' : 'messenger';

      const cfResult = await facebookLiveCf.tryHandleCf({
        shopId,
        message,
        senderId: `test-cf-${shopId}`,
        senderName: 'ລູກຄ້າ Facebook CF (Test)',
        channel,
      });
      if (cfResult.matched) {
        const reply =
          channel === 'comment' && cfResult.commentReply && cfResult.inboxReply && cfResult.commentReply !== cfResult.inboxReply
            ? `${cfResult.commentReply}\n\n--- [Inbox ອັດຕະໂນມັດ] ---\n${cfResult.inboxReply}`
            : cfResult.inboxReply || cfResult.commentReply || '';
        return res.json({
          success: true,
          data: { reply, orderNo: cfResult.orderNo, orderId: cfResult.orderId },
        });
      }

      const reply = await geminiReply.generateReply({
        shopId,
        senderKey: `test:${shopId}`,
        customerMessage: message,
        channel,
        saveMemory: false,
      });
      res.json({ success: true, data: { reply } });
    } catch (error) {
      next(error);
    }
  }
}

export default new FacebookController();
