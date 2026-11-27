import prisma from '../../infrastructure/database/PrismaClient';
import chatRepository from '../../infrastructure/repositories/ChatRepository';
import chatSocketServer from '../../infrastructure/realtime/ChatSocketServer';
import { saveShopImage } from '../../infrastructure/storage/FileStorage';
import { fail, forbidden, notFound } from '../../domain/errors';
import { isSalesDesk } from '../../domain/roles';
import { idParam, shopIdOf } from './http';

class ChatController {
  async uploadImage(req: any, res: any, next: any) {
    try {
      const url = await saveShopImage(req.file.buffer, req.file.mimetype);
      res.json({ success: true, data: { url } });
    } catch (error) {
      next(error);
    }
  }

  /** Opens or resumes a customer's or guest's live chat thread for a given shop. */
  async session(req: any, res: any, next: any) {
    try {
      const shopId = req.body?.shopId ? idParam(req.body.shopId) : 1;
      if (req.user?.userId && !isSalesDesk(req.user.role)) {
        const conv = await chatRepository.getOrCreateForCustomer(req.user.userId, shopId);
        return res.json({
          success: true,
          data: {
            conversation: {
              conversationId: conv.conversationId,
              shopId: conv.shopId,
              customerId: conv.customerId,
              displayName: conv.customer?.fullName || conv.customer?.username || 'Customer',
              phone: conv.customer?.phone || null,
              unreadByCustomer: conv.unreadByCustomer,
            },
            messages: conv.messages,
            guestToken: null,
          },
        });
      }

      const { guestToken, guestName, guestPhone } = req.body ?? {};
      const conv = await chatRepository.getOrCreateForGuest({ guestToken, guestName, guestPhone }, shopId);
      res.json({
        success: true,
        data: {
          conversation: {
            conversationId: conv.conversationId,
            shopId: conv.shopId,
            customerId: null,
            displayName: conv.guestName || 'Guest',
            phone: conv.guestPhone || null,
            unreadByCustomer: conv.unreadByCustomer,
          },
          messages: conv.messages,
          guestToken: conv.guestToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Customer or guest sends a message into their own thread. */
  async sendCustomerMessage(req: any, res: any, next: any) {
    try {
      const conversationId = Number(req.body.conversationId);
      const guestToken = req.body.guestToken ? String(req.body.guestToken) : null;
      const body = String(req.body.body || '').trim();
      if (!conversationId || !body) throw fail('Message is required', 400);

      const conv = await chatRepository.findForParticipant(conversationId, {
        userId: req.user?.userId ?? null,
        role: req.user?.role ?? null,
        guestToken,
      });
      if (!conv) throw forbidden('Cannot access this conversation');

      const senderName = conv.customer?.fullName || conv.customer?.username || conv.guestName || 'Customer';
      const message = await chatRepository.addMessage({
        conversationId,
        senderRole: 'customer',
        senderUserId: req.user?.userId ?? null,
        senderName,
        body,
      });

      chatSocketServer.emitMessage(conversationId, message, {
        conversationId,
        displayName: senderName,
        lastMessageText: message.body,
        lastMessageAt: message.createdAt,
      }, conv.shopId);

      res.status(201).json({ success: true, data: { message } });
    } catch (error) {
      next(error);
    }
  }

  /** Customer or guest marks staff replies in their thread as read. */
  async markCustomerRead(req: any, res: any, next: any) {
    try {
      const conversationId = Number(req.body.conversationId);
      const guestToken = req.body.guestToken ? String(req.body.guestToken) : null;
      const conv = await chatRepository.findForParticipant(conversationId, {
        userId: req.user?.userId ?? null,
        role: req.user?.role ?? null,
        guestToken,
      });
      if (!conv) throw forbidden('Cannot access this conversation');

      await chatRepository.markRead(conversationId, 'customer');
      chatSocketServer.emitRead(conversationId, 'customer', conv.shopId);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  /** Sales desk / Admin: list all conversations + total unread count for the active shop. */
  async listConversations(req: any, res: any, next: any) {
    try {
      const search = String(req.query.search || '').trim();
      const shopId = shopIdOf(req);
      const [conversations, unreadTotal] = await Promise.all([
        chatRepository.listForStaff(search, shopId),
        chatRepository.unreadStaffCount(shopId),
      ]);
      res.json({ success: true, data: { conversations, unreadTotal } });
    } catch (error) {
      next(error);
    }
  }

  /** Sales desk / Admin: open one conversation + customer info + recent orders. */
  async getConversation(req: any, res: any, next: any) {
    try {
      const conversationId = idParam(req.params.id);
      const data = await chatRepository.getDetailForStaff(conversationId, shopIdOf(req));
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  /** Sales desk / Admin: send a reply to a customer/guest. */
  async sendStaffMessage(req: any, res: any, next: any) {
    try {
      const conversationId = idParam(req.params.id);
      const body = String(req.body.body || '').trim();
      if (!body) throw fail('Message is required', 400);

      const conv = await chatRepository.findForParticipant(conversationId, {
        userId: req.user?.userId ?? null,
        role: req.user?.role ?? null,
        shopRole: req.user?.shopRole ?? null,
        shopId: shopIdOf(req),
      });
      if (!conv) throw notFound('Conversation not found');

      const staffUser = await prisma.user.findUnique({
        where: { userId: req.user.userId },
        select: { fullName: true, username: true },
      });
      const senderName = staffUser?.fullName || staffUser?.username || 'Staff';

      const message = await chatRepository.addMessage({
        conversationId,
        senderRole: 'staff',
        senderUserId: req.user.userId,
        senderName,
        body,
      });

      chatSocketServer.emitMessage(conversationId, message, {
        conversationId,
        displayName: senderName,
        lastMessageText: message.body,
        lastMessageAt: message.createdAt,
      }, conv.shopId);

      res.status(201).json({ success: true, data: { message } });
    } catch (error) {
      next(error);
    }
  }

  /** Sales desk / Admin: mark customer messages in a conversation as read. */
  async markStaffRead(req: any, res: any, next: any) {
    try {
      const conversationId = idParam(req.params.id);
      const conv = await chatRepository.findForParticipant(conversationId, {
        userId: req.user?.userId ?? null,
        role: req.user?.role ?? null,
        shopRole: req.user?.shopRole ?? null,
        shopId: shopIdOf(req),
      });
      if (!conv) throw notFound('Conversation not found');
      await chatRepository.markRead(conversationId, 'staff');
      chatSocketServer.emitRead(conversationId, 'staff', conv.shopId);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

export default new ChatController();

