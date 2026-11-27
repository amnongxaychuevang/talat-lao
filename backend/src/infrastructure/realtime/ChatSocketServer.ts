import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from '../database/PrismaClient';
import chatRepository from '../repositories/ChatRepository';
import { isSalesDesk } from '../../domain/roles';

interface SocketIdentity {
  userId: number | null;
  role: string | null;
  name: string;
  staffShopIds: number[];
}

export interface TypingPayload {
  conversationId: number;
  senderRole: 'customer' | 'staff';
  senderName: string;
  isTyping: boolean;
}

class ChatSocketServer {
  private io: Server | null = null;

  attach(server: HttpServer, corsOrigins: string[] | boolean) {
    this.io = new Server(server, {
      path: '/api/socket.io',
      cors: { origin: corsOrigins },
      serveClient: false,
    });

    this.io.use(async (socket, next) => {
      try {
        socket.data.identity = await this.authenticate(socket);
        next();
      } catch {
        socket.data.identity = { userId: null, role: null, name: 'Guest', staffShopIds: [] };
        next();
      }
    });

    this.io.on('connection', (socket: Socket) => {
      const identity: SocketIdentity = socket.data.identity ?? { userId: null, role: null, name: 'Guest', staffShopIds: [] };

      if (identity.role && isSalesDesk(identity.role)) {
        void socket.join('chat:staff:all');
      }
      for (const sid of identity.staffShopIds) {
        void socket.join(`chat:staff:shop:${sid}`);
      }

      socket.on('chat:join', async (payload: unknown, ack?: (ok: boolean) => void) => {
        try {
          const { conversationId, guestToken } = (payload ?? {}) as { conversationId?: unknown; guestToken?: unknown };
          const convId = Number(conversationId);
          if (!Number.isInteger(convId) || convId <= 0) {
            if (typeof ack === 'function') ack(false);
            return;
          }

          const conv = await chatRepository.findForParticipant(convId, {
            userId: identity.userId,
            role: identity.role,
            shopRole: identity.staffShopIds.length ? 'staff' : null,
            guestToken: typeof guestToken === 'string' ? guestToken : null,
          });
          if (!conv) {
            if (typeof ack === 'function') ack(false);
            return;
          }
          const isPlatformStaff = Boolean(identity.role && isSalesDesk(identity.role));
          if (!isPlatformStaff && conv.customerId !== identity.userId && !identity.staffShopIds.includes(conv.shopId) && !(guestToken && conv.guestToken === guestToken)) {
            if (typeof ack === 'function') ack(false);
            return;
          }

          socket.data.guestToken = typeof guestToken === 'string' ? guestToken : null;
          socket.data.conversationId = convId;
          socket.data.conversationShopId = conv.shopId;
          if (!identity.userId && conv.guestName) {
            socket.data.identity.name = conv.guestName;
          }
          await socket.join(`chat:conv:${convId}`);
          if (typeof ack === 'function') ack(true);
        } catch {
          if (typeof ack === 'function') ack(false);
        }
      });

      // Live typing indicator ("ກຳລັງພິມ...") sent purely over Socket.io RAM without touching MySQL
      socket.on('chat:typing', (payload: unknown) => {
        const { conversationId, isTyping, senderName } = (payload ?? {}) as {
          conversationId?: unknown;
          isTyping?: unknown;
          senderName?: unknown;
        };
        const convId = Number(conversationId);
        if (!Number.isInteger(convId) || convId <= 0) return;

        const isStaff = Boolean((identity.role && isSalesDesk(identity.role)) || identity.staffShopIds.length);
        if (!isStaff && socket.data.conversationId !== convId) return;

        const event: TypingPayload = {
          conversationId: convId,
          senderRole: isStaff ? 'staff' : 'customer',
          senderName:
            typeof senderName === 'string' && senderName.trim()
              ? senderName.trim().slice(0, 80)
              : identity.name,
          isTyping: Boolean(isTyping),
        };

        if (isStaff) {
          socket.to(`chat:conv:${convId}`).emit('chat:typing', event);
        } else {
          const shopRoom = socket.data.conversationShopId ? `chat:staff:shop:${socket.data.conversationShopId}` : 'chat:staff:all';
          socket.to(`chat:conv:${convId}`).to(shopRoom).to('chat:staff:all').emit('chat:typing', event);
        }
      });
    });
  }

  private async authenticate(socket: Socket): Promise<SocketIdentity> {
    const rawToken = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
    const token = rawToken.startsWith('Bearer ') ? rawToken.slice(7) : rawToken;
    if (!token) return { userId: null, role: null, name: 'Guest', staffShopIds: [] };

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as { userId?: number };
      if (!decoded?.userId) return { userId: null, role: null, name: 'Guest', staffShopIds: [] };
      const user = await prisma.user.findUnique({
        where: { userId: Number(decoded.userId) },
        select: {
          userId: true,
          role: true,
          isActive: true,
          fullName: true,
          username: true,
          shopMemberships: {
            where: { isActive: true, role: { in: ['owner', 'manager', 'staff'] }, shop: { deletedAt: null, isActive: true } },
            select: { shopId: true },
          },
        },
      });
      if (!user || !user.isActive) return { userId: null, role: null, name: 'Guest', staffShopIds: [] };
      return {
        userId: user.userId,
        role: user.role,
        name: user.fullName || user.username,
        staffShopIds: user.shopMemberships.map((m) => m.shopId),
      };
    } catch {
      return { userId: null, role: null, name: 'Guest', staffShopIds: [] };
    }
  }

  emitMessage(conversationId: number, message: any, summary?: any, shopId = 1) {
    this.io
      ?.to(`chat:conv:${conversationId}`)
      .to(`chat:staff:shop:${shopId}`)
      .to('chat:staff:all')
      .emit('chat:message', { conversationId, message, summary });
  }

  emitRead(conversationId: number, readerRole: 'customer' | 'staff', shopId = 1) {
    this.io
      ?.to(`chat:conv:${conversationId}`)
      .to(`chat:staff:shop:${shopId}`)
      .to('chat:staff:all')
      .emit('chat:read', { conversationId, readerRole });
  }
}

export default new ChatSocketServer();

