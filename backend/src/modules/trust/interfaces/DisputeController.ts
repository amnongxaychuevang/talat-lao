import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, notFound } from '../../../domain/errors';
import { mayAct, mayOpenDispute, sideOf, type DisputeSide, type DisputeStatus } from '../../../domain/disputes';
import { audit, idParam, pageParams, roleInShop, shopIdOf } from '../../../interfaces/controllers/http';
import { privatePath, removePrivateImage, savePrivateImage } from '../../../infrastructure/storage/FileStorage';

// Order complaints: the thread between the customer and the shop, and the platform admin's decision.
// Rules (who may do what) are in domain/disputes.ts.

const summaryInclude = {
  order: { select: { orderNo: true, totalAmount: true, status: true } },
  shop: { select: { name: true, slug: true } },
  customer: { select: { fullName: true, username: true, phone: true } },
  messages: { orderBy: { createdAt: 'desc' as const }, take: 1, select: { side: true, body: true, createdAt: true } },
} as const;

const summary = (d: any) => ({
  disputeId: d.disputeId,
  orderId: d.orderId,
  orderNo: d.order?.orderNo ?? null,
  orderTotal: d.order ? Number(d.order.totalAmount) : null,
  shopId: d.shopId,
  shopName: d.shop?.name ?? null,
  customerName: d.customer ? (d.customer.fullName || d.customer.username) : null,
  reason: d.reason,
  status: d.status,
  resolution: d.resolution,
  escalatedAt: d.escalatedAt,
  resolvedAt: d.resolvedAt,
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
  lastMessage: d.messages?.[0] ? { side: d.messages[0].side, body: String(d.messages[0].body).slice(0, 140), createdAt: d.messages[0].createdAt } : null,
});

const messageView = (m: any) => ({ messageId: m.messageId, side: m.side, body: m.body, hasImage: !!m.imageUrl, createdAt: m.createdAt });

/** The dispute and the caller's side in it; anyone without a side gets "not found". */
async function load(req: any) {
  const dispute = await prisma.orderDispute.findUnique({ where: { disputeId: idParam(req.params.id) }, include: summaryInclude });
  if (!dispute) throw notFound('Complaint not found');
  const side = sideOf(dispute, { userId: req.user.userId, isPlatformAdmin: req.user.role === 'admin', shopRole: roleInShop(req, dispute.shopId) });
  if (!side) throw notFound('Complaint not found');
  return { dispute, side };
}

async function saveImage(req: any) {
  return req.file ? savePrivateImage('disputes', req.file.buffer, req.file.mimetype) : null;
}

class DisputeController {
  /** The buyer opens a complaint on a bill, with the first message (and a photo if they have one). */
  async open(req: any, res: any, next: any) {
    let image: string | null = null;
    try {
      const order = await prisma.order.findUnique({ where: { orderId: idParam(req.params.id) }, select: { orderId: true, shopId: true, customerId: true, status: true, slipUrl: true } });
      if (!order || order.customerId !== req.user.userId) throw notFound('Order not found');
      if (!mayOpenDispute(order, req.user.userId)) throw fail('A complaint can be opened once the order is paid', 409);
      const running = await prisma.orderDispute.count({ where: { orderId: order.orderId, status: { in: ['open', 'escalated'] } } });
      if (running) throw fail('There is already a complaint going on for this order', 409);
      image = await saveImage(req);
      const dispute = await prisma.orderDispute.create({
        data: {
          orderId: order.orderId, shopId: order.shopId, customerId: req.user.userId, reason: req.body.reason,
          messages: { create: { side: 'customer', senderId: req.user.userId, body: req.body.message.trim(), imageUrl: image } },
        },
        include: summaryInclude,
      });
      audit(req, 'create', 'dispute', dispute.disputeId, { orderId: order.orderId, shopId: order.shopId, reason: req.body.reason });
      res.status(201).json({ success: true, data: { dispute: summary(dispute) } });
    } catch (error) {
      await removePrivateImage('disputes', image);
      next(error);
    }
  }

  /** The customer's own complaints. */
  async mine(req: any, res: any, next: any) {
    try {
      const rows = await prisma.orderDispute.findMany({ where: { customerId: req.user.userId }, include: summaryInclude, orderBy: { updatedAt: 'desc' }, take: 100 });
      res.json({ success: true, data: { disputes: rows.map(summary) } });
    } catch (error) {
      next(error);
    }
  }

  /** Back office: the shop's complaints (platform admin: every shop; ?status=escalated for its queue). */
  async list(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const shopId = shopIdOf(req);
      const status = ['open', 'escalated', 'resolved', 'cancelled'].includes(req.query.status) ? req.query.status : undefined;
      const where: any = { ...(shopId ? { shopId } : {}), ...(status ? { status } : {}) };
      const [rows, total, waiting] = await Promise.all([
        prisma.orderDispute.findMany({ where, include: summaryInclude, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.orderDispute.count({ where }),
        prisma.orderDispute.count({ where: { ...(shopId ? { shopId, status: 'open' } : { status: 'escalated' }) } }),
      ]);
      res.json({ success: true, data: { disputes: rows.map(summary), total, page, limit, waiting } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { dispute, side } = await load(req);
      const messages = await prisma.disputeMessage.findMany({ where: { disputeId: dispute.disputeId }, orderBy: { createdAt: 'asc' } });
      res.json({
        success: true,
        data: {
          dispute: summary(dispute),
          side,
          // Only the people in the dispute see the buyer's phone (the shop may call to sort it out).
          customerPhone: side === 'customer' ? null : dispute.customer?.phone ?? null,
          messages: messages.map(messageView),
          can: {
            message: mayAct(side, 'message', dispute.status as DisputeStatus),
            escalate: mayAct(side, 'escalate', dispute.status as DisputeStatus),
            cancel: mayAct(side, 'cancel', dispute.status as DisputeStatus),
            resolve: mayAct(side, 'resolve', dispute.status as DisputeStatus),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async message(req: any, res: any, next: any) {
    let image: string | null = null;
    try {
      const { dispute, side } = await load(req);
      if (!mayAct(side, 'message', dispute.status as DisputeStatus)) throw fail('This complaint is closed', 409);
      const body = String(req.body.body ?? '').trim();
      image = await saveImage(req);
      if (!body && !image) throw fail('Write a message or add a photo');
      const message = await prisma.disputeMessage.create({ data: { disputeId: dispute.disputeId, side, senderId: req.user.userId, body, imageUrl: image } });
      await prisma.orderDispute.update({ where: { disputeId: dispute.disputeId }, data: { updatedAt: new Date() } });
      audit(req, 'update', 'dispute', dispute.disputeId, { message: true, side });
      res.status(201).json({ success: true, data: { message: messageView(message) } });
    } catch (error) {
      await removePrivateImage('disputes', image);
      next(error);
    }
  }

  private async move(req: any, res: any, next: any, action: 'escalate' | 'cancel' | 'resolve') {
    try {
      const { dispute, side } = await load(req);
      if (!mayAct(side, action, dispute.status as DisputeStatus)) throw fail('This cannot be done now', 409);
      const note = String(req.body?.note ?? '').trim();
      if (action === 'resolve' && side === 'platform' && !note) throw fail('Write the decision for both sides');
      const status: DisputeStatus = action === 'escalate' ? 'escalated' : action === 'cancel' ? 'cancelled' : 'resolved';
      const now = new Date();
      const autoText: Record<typeof action, string> = {
        escalate: 'Asked the marketplace to help decide.',
        cancel: 'The customer withdrew the complaint.',
        resolve: side === 'platform' ? 'Marketplace decision:' : 'The customer marked the complaint as settled.',
      };
      await prisma.$transaction([
        prisma.orderDispute.updateMany({
          where: { disputeId: dispute.disputeId, status: dispute.status },
          data: {
            status,
            ...(action === 'escalate' ? { escalatedAt: now } : {}),
            ...(action !== 'escalate' ? { resolvedAt: now, resolvedBy: req.user.userId, resolution: note || null } : {}),
          },
        }),
        prisma.disputeMessage.create({
          data: { disputeId: dispute.disputeId, side: side as DisputeSide, senderId: req.user.userId, body: [autoText[action], note].filter(Boolean).join(' ') },
        }),
      ]);
      audit(req, 'status_change', 'dispute', dispute.disputeId, { from: dispute.status, to: status, side, note: note || undefined });
      res.json({ success: true, data: { status } });
    } catch (error) {
      next(error);
    }
  }

  escalate = (req: any, res: any, next: any) => this.move(req, res, next, 'escalate');
  cancel = (req: any, res: any, next: any) => this.move(req, res, next, 'cancel');
  resolve = (req: any, res: any, next: any) => this.move(req, res, next, 'resolve');

  async image(req: any, res: any, next: any) {
    try {
      const { dispute } = await load(req);
      const message = await prisma.disputeMessage.findFirst({ where: { messageId: idParam(req.params.messageId), disputeId: dispute.disputeId } });
      if (!message?.imageUrl) throw notFound('Photo not found');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(privatePath('disputes', message.imageUrl), (err: any) => err && next(notFound('Photo not found')));
    } catch (error) {
      next(error);
    }
  }
}

export default new DisputeController();
