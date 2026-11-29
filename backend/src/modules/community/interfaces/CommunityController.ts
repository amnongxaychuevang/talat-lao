import prisma from '../../../infrastructure/database/PrismaClient';
import productRepository from '../../../infrastructure/repositories/ProductRepository';
import { fail, notFound } from '../../../domain/errors';
import { audit, idParam, pageParams, requireShopId, roleInShop } from '../../../interfaces/controllers/http';
import { reviewerName } from '../../../domain/reviews';
import { QUESTIONS_PER_DAY, liveStartedText, questionAnsweredText, questionVisible } from '../../../domain/community';
import { pushToUsers } from '../infrastructure/notifyUsers';

// Following shops and questions on products (see domain/community.ts for who sees what).

const publicShop = { isActive: true, deletedAt: null } as const;

const questionView = (q: any, viewerId?: number | null) => ({
  questionId: q.questionId,
  productId: q.productId,
  question: q.question,
  answer: q.answer,
  answeredAt: q.answeredAt,
  createdAt: q.createdAt,
  asker: reviewerName(q.asker?.fullName, q.asker?.username),
  mine: !!viewerId && q.userId === viewerId,
});

const askerSelect = { asker: { select: { fullName: true, username: true } } } as const;

class CommunityController {
  // ── Following ──
  async followState(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const [followers, mine] = await Promise.all([
        prisma.shopFollow.count({ where: { shopId } }),
        req.user?.userId ? prisma.shopFollow.findUnique({ where: { userId_shopId: { userId: req.user.userId, shopId } } }) : null,
      ]);
      res.json({ success: true, data: { followers, following: !!mine } });
    } catch (error) {
      next(error);
    }
  }

  async follow(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      if (!(await prisma.shop.findFirst({ where: { shopId, ...publicShop }, select: { shopId: true } }))) throw notFound('Shop not found');
      await prisma.shopFollow.upsert({ where: { userId_shopId: { userId: req.user.userId, shopId } }, update: {}, create: { userId: req.user.userId, shopId } });
      res.json({ success: true, data: { following: true, followers: await prisma.shopFollow.count({ where: { shopId } }) } });
    } catch (error) {
      next(error);
    }
  }

  async unfollow(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      await prisma.shopFollow.deleteMany({ where: { userId: req.user.userId, shopId } });
      res.json({ success: true, data: { following: false, followers: await prisma.shopFollow.count({ where: { shopId } }) } });
    } catch (error) {
      next(error);
    }
  }

  /** The shops I follow, with whether each is on air now. */
  async myFollows(req: any, res: any, next: any) {
    try {
      const rows = await prisma.shopFollow.findMany({
        where: { userId: req.user.userId, shop: publicShop },
        orderBy: { createdAt: 'desc' },
        include: { shop: { select: { shopId: true, name: true, nameEn: true, slug: true, logoUrl: true, LiveSession: { where: { status: 'live' }, select: { liveId: true }, take: 1 } } } },
      });
      res.json({
        success: true,
        data: { shops: rows.map((r) => ({ shopId: r.shop.shopId, name: r.shop.name, nameEn: r.shop.nameEn, slug: r.shop.slug, logoUrl: r.shop.logoUrl, liveNow: r.shop.LiveSession.length > 0, since: r.createdAt })) },
      });
    } catch (error) {
      next(error);
    }
  }

  // ── Questions ──
  /** Product page: answered questions of the whole family, plus the viewer's own open ones. */
  async productQuestions(req: any, res: any, next: any) {
    try {
      const family = await productRepository.findFamily(idParam(req.params.id));
      if (!family.length) throw notFound('Product not found');
      const viewerId = req.user?.userId ?? null;
      const rows = await prisma.productQuestion.findMany({
        where: { productId: { in: family.map((p) => p.productId) }, hiddenAt: null, OR: [{ answer: { not: null } }, ...(viewerId ? [{ userId: viewerId }] : [])] },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: askerSelect,
      });
      res.json({ success: true, data: { questions: rows.filter((q) => questionVisible(q, viewerId)).map((q) => questionView(q, viewerId)) } });
    } catch (error) {
      next(error);
    }
  }

  async ask(req: any, res: any, next: any) {
    try {
      const product = await prisma.product.findFirst({ where: { productId: idParam(req.params.id), isActive: true, blockedAt: null, shop: publicShop }, select: { productId: true, shopId: true } });
      if (!product) throw notFound('Product not found');
      const since = new Date(Date.now() - 86_400_000);
      if ((await prisma.productQuestion.count({ where: { userId: req.user.userId, createdAt: { gte: since } } })) >= QUESTIONS_PER_DAY) {
        throw fail('Too many questions today, please try again tomorrow', 429);
      }
      const q = await prisma.productQuestion.create({
        data: { productId: product.productId, shopId: product.shopId, userId: req.user.userId, question: req.body.question },
        include: askerSelect,
      });
      res.status(201).json({ success: true, data: { question: questionView(q, req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  /** Back office: the active shop's questions; open ones first. */
  async shopQuestions(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const { page, limit } = pageParams(req.query, 20);
      const skip = (page - 1) * limit;
      const status = req.query.status === 'answered' ? 'answered' : req.query.status === 'all' ? 'all' : 'open';
      const where: any = { shopId, ...(status === 'open' ? { answer: null, hiddenAt: null } : status === 'answered' ? { answer: { not: null } } : {}) };
      const [rows, total, open] = await Promise.all([
        prisma.productQuestion.findMany({
          where, skip, take: limit, orderBy: { createdAt: status === 'open' ? 'asc' : 'desc' },
          include: { ...askerSelect, product: { select: { productId: true, sku: true, name: true, nameEn: true, color: true, size: true, imageUrl: true } } },
        }),
        prisma.productQuestion.count({ where }),
        prisma.productQuestion.count({ where: { shopId, answer: null, hiddenAt: null } }),
      ]);
      res.json({
        success: true,
        data: {
          questions: rows.map((q) => ({ ...questionView(q), hidden: !!q.hiddenAt, product: q.product })),
          total, page, limit, open,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Own shop's question (another shop's answers 404). */
  private async ownQuestion(req: any) {
    const q = await prisma.productQuestion.findUnique({ where: { questionId: idParam(req.params.id) }, include: { product: { select: { name: true, nameEn: true } } } });
    if (!q || !roleInShop(req, q.shopId) || (req.user.role !== 'admin' && q.shopId !== req.user.shopId)) throw notFound('Question not found');
    return q;
  }

  async answer(req: any, res: any, next: any) {
    try {
      const q = await this.ownQuestion(req);
      const answer = String(req.body.answer).trim();
      const updated = await prisma.productQuestion.update({
        where: { questionId: q.questionId },
        data: { answer, answeredBy: req.user.userId, answeredAt: new Date() },
        include: askerSelect,
      });
      audit(req, q.answer ? 'update' : 'answer', 'product_question', q.questionId);
      // Tell the asker (first answer only; an edit is not news).
      if (!q.answer) {
        void pushToUsers([q.userId], (lang) => questionAnsweredText(lang, (lang === 'en' && q.product.nameEn) || q.product.name, answer), { url: `/product/${q.productId}#questions`, tag: `question-${q.questionId}` })
          .catch((err) => console.error('Answer push failed:', err));
      }
      res.json({ success: true, data: { question: questionView(updated) } });
    } catch (error) {
      next(error);
    }
  }

  async setHidden(req: any, res: any, next: any) {
    try {
      const q = await this.ownQuestion(req);
      await prisma.productQuestion.update({ where: { questionId: q.questionId }, data: { hiddenAt: req.body.hidden ? new Date() : null } });
      audit(req, req.body.hidden ? 'hide' : 'unhide', 'product_question', q.questionId);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

/** A shop went on air: tell its followers (fire and forget from the Live controller). */
export async function notifyFollowersLive(shopId: number, live: { liveId: number; title: string }) {
  const [shop, followers] = await Promise.all([
    prisma.shop.findUnique({ where: { shopId }, select: { name: true, nameEn: true, slug: true } }),
    prisma.shopFollow.findMany({ where: { shopId, user: { isActive: true } }, select: { userId: true } }),
  ]);
  if (!shop || !followers.length) return 0;
  return pushToUsers(
    followers.map((f) => f.userId),
    (lang) => liveStartedText(lang, (lang === 'en' && shop.nameEn) || shop.name, live.title),
    { url: `/shop/${shop.slug}`, tag: `live-${live.liveId}` },
  );
}

const controller = new CommunityController();
// Bound once: methods are passed to Express as plain functions and use `this`.
for (const key of Object.getOwnPropertyNames(CommunityController.prototype)) {
  const fn = (controller as any)[key];
  if (key !== 'constructor' && typeof fn === 'function') (controller as any)[key] = fn.bind(controller);
}
export default controller;
