import prisma from '../../../infrastructure/database/PrismaClient';
import geminiReply from './GeminiReplyService';
import fbGraph from './FacebookGraphService';
import facebookLiveCf from './FacebookLiveCfService';
import { COMMENT_POLL_POSTS, commentsToHandle } from '../../../domain/facebookComments';

// One way to answer a Facebook comment, used by the webhook and by the comment poller.
// The comment is claimed first (fb_handled_comments): whichever path gets there first answers it.

export interface PageShop {
  shopId: number;
  fbPageId: string;
  fbAccessToken: string;
}

export interface IncomingComment {
  commentId: string;
  message: string;
  fromId: string;
  fromName: string | null;
}

/** true = this call claimed the comment (it was not handled before). */
async function claim(shopId: number, commentId: string, source: 'webhook' | 'poll') {
  try {
    await prisma.fbHandledComment.create({ data: { commentId, shopId, source } });
    return true;
  } catch (err: any) {
    if (err?.code === 'P2002') return false; // already handled by the other path
    throw err;
  }
}

export async function answerComment(shop: PageShop, c: IncomingComment, source: 'webhook' | 'poll') {
  if (!(await claim(shop.shopId, c.commentId, source))) return false;

  // "CF A1 x2": make the bill, confirm under the comment and in the inbox.
  const cf = await facebookLiveCf.tryHandleCf({ shopId: shop.shopId, message: c.message, senderId: c.fromId, senderName: c.fromName, channel: 'comment' });
  if (cf.matched) {
    if (cf.commentReply) await fbGraph.replyToComment(shop.fbAccessToken, c.commentId, cf.commentReply);
    if (cf.inboxReply) await fbGraph.sendPrivateReply(shop.fbAccessToken, shop.fbPageId, c.commentId, cf.inboxReply);
    return true;
  }

  // Anything else: the shop's AI answers under the comment and in a private message.
  const reply = await geminiReply.generateReply({
    shopId: shop.shopId,
    senderKey: `${shop.shopId}:comment:${c.fromId}`,
    customerMessage: c.message,
    channel: 'comment',
    saveMemory: false,
  });
  await fbGraph.replyToComment(shop.fbAccessToken, c.commentId, reply);
  await fbGraph.sendPrivateReply(shop.fbAccessToken, shop.fbPageId, c.commentId, reply);
  return true;
}

/** One poller pass over every shop with a connected page and auto-reply on. Returns comments answered. */
export async function pollPageComments(now = new Date()) {
  const shops = await prisma.shop.findMany({
    where: { deletedAt: null, isActive: true, aiAutoReply: true, fbPageId: { not: null }, fbAccessToken: { not: null } },
    select: { shopId: true, fbPageId: true, fbAccessToken: true },
  });
  let answered = 0;
  for (const s of shops) {
    const shop = s as PageShop;
    try {
      const comments = await fbGraph.recentComments(shop.fbAccessToken, shop.fbPageId, COMMENT_POLL_POSTS);
      const ids = comments.map((c) => c.id);
      const handled = new Set(
        ids.length ? (await prisma.fbHandledComment.findMany({ where: { commentId: { in: ids } }, select: { commentId: true } })).map((r) => r.commentId) : [],
      );
      for (const c of commentsToHandle(comments, { pageId: shop.fbPageId, handled, now })) {
        try {
          if (await answerComment(shop, { commentId: c.id, message: c.message!.trim(), fromId: c.fromId!, fromName: c.fromName ?? null }, 'poll')) answered += 1;
        } catch (err) {
          console.error(`Comment poller: answering ${c.id} failed:`, err);
        }
      }
    } catch (err) {
      // One page failing (expired token, Facebook down) must not stop the others.
      console.error(`Comment poller: page ${shop.fbPageId} (shop ${shop.shopId}) skipped:`, (err as Error).message);
    }
  }
  // Keep the handled list small: the poller only looks 10 minutes back, a week of history is plenty.
  await prisma.fbHandledComment.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 7 * 24 * 3600_000) } } });
  return answered;
}
