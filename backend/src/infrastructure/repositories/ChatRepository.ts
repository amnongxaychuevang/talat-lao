import { Prisma } from '@prisma/client';
import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import { fail, notFound } from '../../domain/errors';

export interface ChatSessionGuestInput {
  guestToken?: string;
  guestName?: string;
  guestPhone?: string;
}

export interface SendChatMessageInput {
  conversationId: number;
  senderRole: 'customer' | 'staff';
  senderUserId?: number | null;
  senderName: string;
  body: string;
}

interface RawConversationRow {
  conversationId: number;
  shopId: number;
  customerId: number | null;
  guestToken: string | null;
  guestName: string | null;
  guestPhone: string | null;
  lastMessageText: string | null;
  lastMessageAt: Date;
  unreadByStaff: number;
  unreadByCustomer: number;
  userFullName?: string | null;
  username?: string | null;
  userPhone?: string | null;
  discountPercent?: any;
}

interface RawMessageRow {
  messageId: number;
  conversationId: number;
  senderRole: 'customer' | 'staff';
  senderUserId: number | null;
  senderName: string;
  body: string;
  isRead: number | boolean;
  createdAt: Date;
}

const mapMessage = (m: RawMessageRow) => ({
  messageId: Number(m.messageId),
  conversationId: Number(m.conversationId),
  senderRole: m.senderRole,
  senderUserId: m.senderUserId !== null ? Number(m.senderUserId) : null,
  senderName: m.senderName,
  body: m.body,
  isRead: Boolean(m.isRead),
  createdAt: m.createdAt,
});

class ChatRepository {
  private async fetchMessages(conversationId: number, limit = 150) {
    const rows = await prisma.$queryRaw<RawMessageRow[]>`
      SELECT
        message_id AS messageId,
        conversation_id AS conversationId,
        sender_role AS senderRole,
        sender_user_id AS senderUserId,
        sender_name AS senderName,
        body,
        is_read AS isRead,
        created_at AS createdAt
      FROM chat_messages
      WHERE conversation_id = ${conversationId}
      ORDER BY created_at ASC
      LIMIT ${limit}
    `;
    return rows.map(mapMessage);
  }

  private async fetchConversationById(conversationId: number): Promise<RawConversationRow | null> {
    const rows = await prisma.$queryRaw<RawConversationRow[]>`
      SELECT
        c.conversation_id AS conversationId,
        c.shop_id AS shopId,
        c.customer_id AS customerId,
        c.guest_token AS guestToken,
        c.guest_name AS guestName,
        c.guest_phone AS guestPhone,
        c.last_message_text AS lastMessageText,
        c.last_message_at AS lastMessageAt,
        c.unread_by_staff AS unreadByStaff,
        c.unread_by_customer AS unreadByCustomer,
        u.full_name AS userFullName,
        u.username AS username,
        u.phone AS userPhone,
        u.discount_percent AS discountPercent
      FROM chat_conversations c
      LEFT JOIN users u ON u.user_id = c.customer_id
      WHERE c.conversation_id = ${conversationId}
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  async getOrCreateForCustomer(userId: number, shopId = 1) {
    await prisma.$executeRaw`
      INSERT IGNORE INTO chat_conversations (shop_id, customer_id, last_message_at, created_at)
      VALUES (${shopId}, ${userId}, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
    `;
    const rows = await prisma.$queryRaw<RawConversationRow[]>`
      SELECT
        c.conversation_id AS conversationId,
        c.shop_id AS shopId,
        c.customer_id AS customerId,
        c.guest_token AS guestToken,
        c.guest_name AS guestName,
        c.guest_phone AS guestPhone,
        c.last_message_text AS lastMessageText,
        c.last_message_at AS lastMessageAt,
        c.unread_by_staff AS unreadByStaff,
        c.unread_by_customer AS unreadByCustomer,
        u.full_name AS userFullName,
        u.username AS username,
        u.phone AS userPhone,
        u.discount_percent AS discountPercent
      FROM chat_conversations c
      LEFT JOIN users u ON u.user_id = c.customer_id
      WHERE c.shop_id = ${shopId} AND c.customer_id = ${userId}
      LIMIT 1
    `;
    const conv = rows[0]!;
    const messages = await this.fetchMessages(Number(conv.conversationId));
    return {
      conversationId: Number(conv.conversationId),
      shopId: Number(conv.shopId),
      customerId: Number(conv.customerId),
      guestToken: null,
      guestName: null,
      guestPhone: null,
      unreadByStaff: Number(conv.unreadByStaff),
      unreadByCustomer: Number(conv.unreadByCustomer),
      customer: {
        userId,
        username: conv.username ?? '',
        fullName: conv.userFullName ?? null,
        phone: conv.userPhone ?? null,
        discountPercent: conv.discountPercent ?? null,
      },
      messages,
    };
  }

  async getOrCreateForGuest(input: ChatSessionGuestInput, shopId = 1) {
    const token = input.guestToken?.trim();
    if (token) {
      const existing = await prisma.$queryRaw<RawConversationRow[]>`
        SELECT
          conversation_id AS conversationId,
          shop_id AS shopId,
          customer_id AS customerId,
          guest_token AS guestToken,
          guest_name AS guestName,
          guest_phone AS guestPhone,
          last_message_text AS lastMessageText,
          last_message_at AS lastMessageAt,
          unread_by_staff AS unreadByStaff,
          unread_by_customer AS unreadByCustomer
        FROM chat_conversations
        WHERE guest_token = ${token} AND shop_id = ${shopId}
        LIMIT 1
      `;
      if (existing[0]) {
        const c = existing[0];
        const newName = input.guestName?.trim();
        const newPhone = input.guestPhone?.trim();
        if ((newName && newName !== c.guestName) || (newPhone && newPhone !== c.guestPhone)) {
          await prisma.$executeRaw`
            UPDATE chat_conversations
            SET guest_name = COALESCE(${newName || null}, guest_name),
                guest_phone = COALESCE(${newPhone || null}, guest_phone)
            WHERE conversation_id = ${Number(c.conversationId)}
          `;
          if (newName) c.guestName = newName;
          if (newPhone) c.guestPhone = newPhone;
        }
        return {
          conversationId: Number(c.conversationId),
          shopId: Number(c.shopId),
          customerId: null,
          guestToken: c.guestToken,
          guestName: c.guestName,
          guestPhone: c.guestPhone,
          unreadByStaff: Number(c.unreadByStaff),
          unreadByCustomer: Number(c.unreadByCustomer),
          messages: await this.fetchMessages(Number(c.conversationId)),
        };
      }
    }

    const guestName = input.guestName?.trim() || `ແຂກ #${Math.floor(1000 + Math.random() * 9000)}`;
    const guestPhone = input.guestPhone?.trim() || null;

    const newToken = crypto.randomBytes(24).toString('hex');
    await prisma.$executeRaw`
      INSERT INTO chat_conversations (shop_id, guest_token, guest_name, guest_phone, last_message_at, created_at)
      VALUES (${shopId}, ${newToken}, ${guestName}, ${guestPhone}, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
    `;
    const created = await prisma.$queryRaw<RawConversationRow[]>`
      SELECT
        conversation_id AS conversationId,
        shop_id AS shopId,
        guest_token AS guestToken,
        guest_name AS guestName,
        guest_phone AS guestPhone,
        unread_by_staff AS unreadByStaff,
        unread_by_customer AS unreadByCustomer
      FROM chat_conversations
      WHERE guest_token = ${newToken}
      LIMIT 1
    `;
    const conv = created[0]!;
    return {
      conversationId: Number(conv.conversationId),
      shopId: Number(conv.shopId),
      customerId: null,
      guestToken: conv.guestToken,
      guestName: conv.guestName,
      guestPhone: conv.guestPhone,
      unreadByStaff: 0,
      unreadByCustomer: 0,
      messages: [],
    };
  }

  async findForParticipant(conversationId: number, opts: { userId?: number | null; role?: string | null; shopRole?: string | null; shopId?: number; guestToken?: string | null }) {
    const conv = await this.fetchConversationById(conversationId);
    if (!conv) return null;

    const formatted = {
      conversationId: Number(conv.conversationId),
      shopId: Number(conv.shopId),
      customerId: conv.customerId !== null ? Number(conv.customerId) : null,
      guestToken: conv.guestToken,
      guestName: conv.guestName,
      guestPhone: conv.guestPhone,
      customer: conv.customerId
        ? {
            userId: Number(conv.customerId),
            username: conv.username ?? '',
            fullName: conv.userFullName ?? null,
            phone: conv.userPhone ?? null,
            discountPercent: conv.discountPercent ?? null,
          }
        : null,
    };

    const isShopStaff = opts.role === 'admin' || opts.role === 'employee' || ['owner', 'manager', 'staff'].includes(opts.shopRole || '');
    if (isShopStaff) {
      if (opts.shopId && formatted.shopId !== opts.shopId) return null;
      return formatted;
    }
    if (opts.userId && formatted.customerId === opts.userId) return formatted;
    if (opts.guestToken && formatted.guestToken && formatted.guestToken === opts.guestToken) return formatted;
    return null;
  }

  async listForStaff(search?: string, shopId?: number) {
    const q = search?.trim();
    const pattern = q ? `%${q}%` : null;
    const shopSql = shopId ? Prisma.sql`AND c.shop_id = ${shopId}` : Prisma.empty;

    const rows = pattern
      ? await prisma.$queryRaw<RawConversationRow[]>`
          SELECT
            c.conversation_id AS conversationId,
            c.shop_id AS shopId,
            c.customer_id AS customerId,
            c.guest_name AS guestName,
            c.guest_phone AS guestPhone,
            c.last_message_text AS lastMessageText,
            c.last_message_at AS lastMessageAt,
            c.unread_by_staff AS unreadByStaff,
            c.unread_by_customer AS unreadByCustomer,
            u.full_name AS userFullName,
            u.username AS username,
            u.phone AS userPhone,
            u.discount_percent AS discountPercent
          FROM chat_conversations c
          LEFT JOIN users u ON u.user_id = c.customer_id
          WHERE (c.guest_name LIKE ${pattern}
             OR c.guest_phone LIKE ${pattern}
             OR c.last_message_text LIKE ${pattern}
             OR u.full_name LIKE ${pattern}
             OR u.username LIKE ${pattern}
             OR u.phone LIKE ${pattern})
            ${shopSql}
          ORDER BY c.unread_by_staff DESC, c.last_message_at DESC
          LIMIT 100
        `
      : await prisma.$queryRaw<RawConversationRow[]>`
          SELECT
            c.conversation_id AS conversationId,
            c.shop_id AS shopId,
            c.customer_id AS customerId,
            c.guest_name AS guestName,
            c.guest_phone AS guestPhone,
            c.last_message_text AS lastMessageText,
            c.last_message_at AS lastMessageAt,
            c.unread_by_staff AS unreadByStaff,
            c.unread_by_customer AS unreadByCustomer,
            u.full_name AS userFullName,
            u.username AS username,
            u.phone AS userPhone,
            u.discount_percent AS discountPercent
          FROM chat_conversations c
          LEFT JOIN users u ON u.user_id = c.customer_id
          WHERE (c.last_message_text IS NOT NULL OR c.guest_token IS NOT NULL)
            ${shopSql}
          ORDER BY c.unread_by_staff DESC, c.last_message_at DESC
          LIMIT 100
        `;

    return rows.map((c) => ({
      conversationId: Number(c.conversationId),
      shopId: Number(c.shopId),
      customerId: c.customerId !== null ? Number(c.customerId) : null,
      displayName: c.userFullName || c.username || c.guestName || 'Guest',
      phone: c.userPhone || c.guestPhone || null,
      isMember: Boolean(c.customerId),
      discountPercent: c.discountPercent !== null && c.discountPercent !== undefined ? Number(c.discountPercent) : null,
      lastMessageText: c.lastMessageText,
      lastMessageAt: c.lastMessageAt,
      unreadByStaff: Number(c.unreadByStaff),
      unreadByCustomer: Number(c.unreadByCustomer),
    }));
  }

  async getDetailForStaff(conversationId: number, shopId?: number) {
    const conv = await this.fetchConversationById(conversationId);
    if (!conv || (shopId && Number(conv.shopId) !== shopId)) throw notFound('Conversation not found');

    const messages = await this.fetchMessages(conversationId, 200);
    const phone = conv.userPhone || conv.guestPhone;
    const recentOrders = await prisma.order.findMany({
      where: {
        ...(shopId ? { shopId } : {}),
        ...(conv.customerId
          ? { customerId: Number(conv.customerId) }
          : phone
            ? { contactPhone: phone }
            : { orderId: -1 }),
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        orderId: true,
        orderNo: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
    });

    return {
      conversation: {
        conversationId: Number(conv.conversationId),
        customerId: conv.customerId !== null ? Number(conv.customerId) : null,
        displayName: conv.userFullName || conv.username || conv.guestName || 'Guest',
        phone: conv.userPhone || conv.guestPhone || null,
        isMember: Boolean(conv.customerId),
        discountPercent: conv.discountPercent !== null && conv.discountPercent !== undefined ? Number(conv.discountPercent) : null,
        lastMessageText: conv.lastMessageText,
        lastMessageAt: conv.lastMessageAt,
        unreadByStaff: Number(conv.unreadByStaff),
        unreadByCustomer: Number(conv.unreadByCustomer),
      },
      messages,
      recentOrders: recentOrders.map((o) => ({
        ...o,
        totalAmount: Number(o.totalAmount),
      })),
    };
  }

  async addMessage(input: SendChatMessageInput) {
    const body = input.body.trim();
    if (!body) throw fail('Message cannot be empty', 400);
    const preview = body.length > 480 ? `${body.slice(0, 480)}…` : body;

    await prisma.$executeRaw`
      INSERT INTO chat_messages (conversation_id, sender_role, sender_user_id, sender_name, body, is_read, created_at)
      VALUES (${input.conversationId}, ${input.senderRole}, ${input.senderUserId ?? null}, ${input.senderName}, ${body}, false, UTC_TIMESTAMP(3))
    `;

    if (input.senderRole === 'customer') {
      await prisma.$executeRaw`
        UPDATE chat_conversations
        SET last_message_text = ${preview},
            last_message_at = UTC_TIMESTAMP(3),
            unread_by_staff = unread_by_staff + 1,
            updated_at = UTC_TIMESTAMP(3)
        WHERE conversation_id = ${input.conversationId}
      `;
    } else {
      await prisma.$executeRaw`
        UPDATE chat_conversations
        SET last_message_text = ${preview},
            last_message_at = UTC_TIMESTAMP(3),
            unread_by_customer = unread_by_customer + 1,
            updated_at = UTC_TIMESTAMP(3)
        WHERE conversation_id = ${input.conversationId}
      `;
    }

    const rows = await prisma.$queryRaw<RawMessageRow[]>`
      SELECT
        message_id AS messageId,
        conversation_id AS conversationId,
        sender_role AS senderRole,
        sender_user_id AS senderUserId,
        sender_name AS senderName,
        body,
        is_read AS isRead,
        created_at AS createdAt
      FROM chat_messages
      WHERE conversation_id = ${input.conversationId}
      ORDER BY message_id DESC
      LIMIT 1
    `;
    return mapMessage(rows[0]!);
  }

  async markRead(conversationId: number, readerRole: 'customer' | 'staff') {
    const senderSide = readerRole === 'staff' ? 'customer' : 'staff';
    await prisma.$executeRaw`
      UPDATE chat_messages
      SET is_read = true
      WHERE conversation_id = ${conversationId} AND sender_role = ${senderSide} AND is_read = false
    `;
    if (readerRole === 'staff') {
      await prisma.$executeRaw`
        UPDATE chat_conversations
        SET unread_by_staff = 0, updated_at = UTC_TIMESTAMP(3)
        WHERE conversation_id = ${conversationId}
      `;
    } else {
      await prisma.$executeRaw`
        UPDATE chat_conversations
        SET unread_by_customer = 0, updated_at = UTC_TIMESTAMP(3)
        WHERE conversation_id = ${conversationId}
      `;
    }
  }

  async unreadStaffCount(shopId?: number): Promise<number> {
    const rows = shopId
      ? await prisma.$queryRaw<{ total: any }[]>`
          SELECT COALESCE(SUM(unread_by_staff), 0) AS total FROM chat_conversations WHERE shop_id = ${shopId}
        `
      : await prisma.$queryRaw<{ total: any }[]>`
          SELECT COALESCE(SUM(unread_by_staff), 0) AS total FROM chat_conversations
        `;
    return Number(rows[0]?.total ?? 0);
  }
}

export default new ChatRepository();
