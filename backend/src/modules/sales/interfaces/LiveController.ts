import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, notFound } from '../../../domain/errors';
import { audit, idParam, requireShopId, shopIdOf } from '../../../interfaces/controllers/http';
import { shopTakesOrders } from '../../../domain/shopPlans';
import { notifyFollowersLive } from '../../community/interfaces/CommunityController';

// Facebook Live planning: the shop schedules a Live and its line-up (each product with a short code
// viewers type, "CF A1 x2", and an optional Live price). Starting the Live makes those codes and prices
// work in the CF handler (FacebookLiveCfService); the dashboard shows how many CF bills got paid.

const CODE = /^[A-Z0-9-]{1,20}$/;

const itemInclude = { product: { select: { productId: true, sku: true, name: true, nameEn: true, color: true, size: true, imageUrl: true, standardPrice: true, stockQty: true, isActive: true } } } as const;

const itemView = (i: any) => ({
  itemId: i.itemId,
  code: i.code,
  livePrice: i.livePrice === null ? null : Number(i.livePrice),
  sortOrder: i.sortOrder,
  productId: i.product.productId,
  sku: i.product.sku,
  name: i.product.name,
  nameEn: i.product.nameEn,
  color: i.product.color,
  size: i.product.size,
  imageUrl: i.product.imageUrl,
  standardPrice: Number(i.product.standardPrice),
  inStock: i.product.stockQty > 0 && i.product.isActive,
});

/** CF bills of these Lives (or of the shop in a period): made, paid, money in. */
async function cfStats(where: any) {
  const [made, paid, cancelled, money] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.count({ where: { ...where, paidAt: { not: null }, status: { not: 'cancelled' } } }),
    prisma.order.count({ where: { ...where, status: 'cancelled' } }),
    prisma.order.aggregate({ where: { ...where, paidAt: { not: null }, status: { not: 'cancelled' } }, _sum: { totalAmount: true } }),
  ]);
  return { orders: made, paid, cancelled, conversion: made ? Math.round((paid / made) * 1000) / 10 : null, revenue: Number(money._sum.totalAmount ?? 0) };
}

const liveView = async (l: any, withStats = false) => ({
  liveId: l.liveId,
  shopId: l.shopId,
  title: l.title,
  startsAt: l.startsAt,
  endedAt: l.endedAt,
  status: l.status,
  liveUrl: l.liveUrl,
  note: l.note,
  items: (l.items ?? []).sort((a: any, b: any) => a.sortOrder - b.sortOrder).map(itemView),
  ...(withStats ? { stats: await cfStats({ liveId: l.liveId }) } : {}),
});

/** The line-up: codes in capitals, unique in the Live, products of this shop only. */
async function cleanItems(shopId: number, raw: any[]) {
  const items = (raw ?? []).map((i: any, n: number) => ({
    productId: Number(i.productId),
    code: String(i.code ?? '').trim().toUpperCase(),
    livePrice: i.livePrice === null || i.livePrice === undefined || i.livePrice === '' ? null : Number(i.livePrice),
    sortOrder: n,
  }));
  for (const i of items) {
    if (!CODE.test(i.code)) throw fail(`Code "${i.code}" must be 1–20 letters, digits or -`);
    if (i.livePrice !== null && (!Number.isFinite(i.livePrice) || i.livePrice < 0)) throw fail('Live price cannot be negative');
  }
  if (new Set(items.map((i) => i.code)).size !== items.length) throw fail('Each code can be used once in a Live');
  if (new Set(items.map((i) => i.productId)).size !== items.length) throw fail('Each product can be in a Live once');
  const own = await prisma.product.count({ where: { shopId, productId: { in: items.map((i) => i.productId) } } });
  if (own !== items.length) throw notFound('Some products were not found');
  return items;
}

async function ownLive(req: any) {
  const live = await prisma.liveSession.findUnique({ where: { liveId: idParam(req.params.id) }, include: { items: { include: itemInclude } } });
  const sid = shopIdOf(req);
  if (!live || (sid && live.shopId !== sid)) throw notFound('Live not found');
  return live;
}

class LiveController {
  async list(req: any, res: any, next: any) {
    try {
      const shopId = shopIdOf(req);
      const lives = await prisma.liveSession.findMany({
        where: shopId ? { shopId } : {},
        include: { items: { include: itemInclude } },
        orderBy: [{ startsAt: 'desc' }],
        take: 100,
      });
      res.json({ success: true, data: { lives: await Promise.all(lives.map((l) => liveView(l, true))) } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { live: await liveView(await ownLive(req), true) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const items = await cleanItems(shopId, req.body.items);
      const live = await prisma.liveSession.create({
        data: {
          shopId, title: req.body.title.trim(), startsAt: new Date(req.body.startsAt), liveUrl: req.body.liveUrl?.trim() || null, note: req.body.note?.trim() || null,
          items: { create: items },
        },
        include: { items: { include: itemInclude } },
      });
      audit(req, 'create', 'live', live.liveId, { title: live.title, items: items.length });
      res.status(201).json({ success: true, data: { live: await liveView(live, true) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const before = await ownLive(req);
      if (before.status === 'ended') throw fail('An ended Live cannot be changed', 409);
      const items = req.body.items ? await cleanItems(before.shopId, req.body.items) : null;
      const live = await prisma.liveSession.update({
        where: { liveId: before.liveId },
        data: {
          ...(req.body.title !== undefined ? { title: req.body.title.trim() } : {}),
          ...(req.body.startsAt !== undefined ? { startsAt: new Date(req.body.startsAt) } : {}),
          ...(req.body.liveUrl !== undefined ? { liveUrl: req.body.liveUrl?.trim() || null } : {}),
          ...(req.body.note !== undefined ? { note: req.body.note?.trim() || null } : {}),
          ...(items ? { items: { deleteMany: {}, create: items } } : {}),
        },
        include: { items: { include: itemInclude } },
      });
      audit(req, 'update', 'live', live.liveId, { title: live.title });
      res.json({ success: true, data: { live: await liveView(live, true) } });
    } catch (error) {
      next(error);
    }
  }

  /** On air (its codes and prices start working; any other Live of the shop ends) or ended. */
  async setStatus(req: any, res: any, next: any) {
    try {
      const before = await ownLive(req);
      const status = req.body.status as 'live' | 'ended';
      if (before.status === 'ended') throw fail('This Live has ended', 409);
      if (status === 'live') {
        const shop = await prisma.shop.findUniqueOrThrow({ where: { shopId: before.shopId }, select: { isActive: true, deletedAt: true, planEndsAt: true } });
        if (!shopTakesOrders({ isActive: shop.isActive, deleted: !!shop.deletedAt, planEndsAt: shop.planEndsAt })) throw fail('The shop is not taking orders (check its package)', 409);
        await prisma.$transaction([
          prisma.liveSession.updateMany({ where: { shopId: before.shopId, status: 'live', liveId: { not: before.liveId } }, data: { status: 'ended', endedAt: new Date() } }),
          prisma.liveSession.update({ where: { liveId: before.liveId }, data: { status: 'live' } }),
        ]);
        // Followers hear about it once, when the Live first goes on air.
        if (before.status === 'scheduled') void notifyFollowersLive(before.shopId, before).catch((err) => console.error('Live push failed:', err));
      } else {
        await prisma.liveSession.update({ where: { liveId: before.liveId }, data: { status: 'ended', endedAt: new Date() } });
      }
      audit(req, 'status_change', 'live', before.liveId, { from: before.status, to: status });
      res.json({ success: true, data: { live: await liveView(await ownLive(req), true) } });
    } catch (error) {
      next(error);
    }
  }

  /** Public, on the shop page: Lives on air now and coming up, with their line-up. */
  async upcoming(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const lives = await prisma.liveSession.findMany({
        where: { shopId, OR: [{ status: 'live' }, { status: 'scheduled', startsAt: { gte: new Date(Date.now() - 6 * 3_600_000) } }] },
        include: { items: { include: itemInclude } },
        orderBy: [{ status: 'asc' }, { startsAt: 'asc' }],
        take: 5,
      });
      res.json({ success: true, data: { lives: await Promise.all(lives.map((l) => liveView(l))) } });
    } catch (error) {
      next(error);
    }
  }

  /** Dashboard: Facebook CF bills in a period (all Lives and posts), how many got paid, and the best Lives. */
  async cfReport(req: any, res: any, next: any) {
    try {
      const shopId = shopIdOf(req);
      const to = req.query.to ? new Date(String(req.query.to)) : new Date();
      const from = req.query.from ? new Date(String(req.query.from)) : new Date(to.getTime() - 30 * 86_400_000);
      const where = { source: 'facebook_cf', createdAt: { gte: from, lte: to }, ...(shopId ? { shopId } : {}) };
      const totals = await cfStats(where);
      const lives = await prisma.liveSession.findMany({
        // Planned in the period, or with CF bills in it (a Live started earlier or later than planned).
        where: { ...(shopId ? { shopId } : {}), OR: [{ startsAt: { gte: from, lte: to } }, { orders: { some: { createdAt: { gte: from, lte: to } } } }] },
        orderBy: { startsAt: 'desc' },
        take: 10,
      });
      const byLive = await Promise.all(lives.map(async (l) => ({ liveId: l.liveId, title: l.title, startsAt: l.startsAt, status: l.status, ...(await cfStats({ liveId: l.liveId })) })));
      res.json({ success: true, data: { from, to, totals, lives: byLive } });
    } catch (error) {
      next(error);
    }
  }
}

export default new LiveController();
