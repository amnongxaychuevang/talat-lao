import { decodeAccessToken } from '../../application/use-cases/auth/tokens';
import prisma from '../../infrastructure/database/PrismaClient';

const decode = (header?: string) => {
  if (!header || !header.startsWith('Bearer ')) return null;
  return decodeAccessToken(header.slice(7));
};

// The session (device) of the token must still be signed in: "sign out this device" applies at once.
const sessionCheck = (sid: unknown) =>
  typeof sid === 'string'
    ? { refreshTokens: { where: { sessionId: sid, revokedAt: null, expiresAt: { gt: new Date() } }, select: { tokenId: true }, take: 1 } }
    : {};

const userSelect = {
  userId: true,
  isActive: true,
  role: true,
  shopMemberships: {
    // Only working memberships of open shops count: a suspended shop or a removed member has no back office.
    where: { isActive: true, shop: { deletedAt: null, isActive: true } },
    select: { shopId: true, role: true },
    orderBy: { shopId: 'asc' as const },
  },
};

type Membership = { shopId: number; role: string };

export interface ShopContext {
  shopId: number | undefined;
  shopRole: string | undefined;
  shopIds: number[];
  memberships: Membership[];
}

/**
 * Which shop this request works in.
 * - Platform admin: the shop asked for (x-shop-id / ?shopId), "all" = every shop (shopId undefined),
 *   otherwise their first membership; with no membership at all, every shop.
 * - Everyone else: only a shop they are an active member of. Asking for another shop is refused;
 *   with no membership there is no shop (shopId undefined) and the back-office guards refuse them.
 */
export function resolveShopContext(
  user: { role: string; shopMemberships: Membership[] },
  rawShop: unknown,
): ShopContext | 'forbidden' {
  const requestedStr = rawShop !== undefined && rawShop !== null ? String(rawShop).trim() : '';
  const requestedId = /^\d+$/.test(requestedStr) && Number(requestedStr) > 0 ? Number(requestedStr) : null;
  const memberships = user.shopMemberships.map((m) => ({ shopId: m.shopId, role: String(m.role) }));
  const shopIds = memberships.map((m) => m.shopId);
  const first = memberships[0];

  if (user.role === 'admin') {
    if (requestedStr === 'all') return { shopId: undefined, shopRole: 'owner', shopIds, memberships };
    if (requestedId) return { shopId: requestedId, shopRole: 'owner', shopIds, memberships };
    return { shopId: first?.shopId, shopRole: 'owner', shopIds, memberships };
  }
  if (requestedId) {
    const match = memberships.find((m) => m.shopId === requestedId);
    if (!match) return 'forbidden';
    return { shopId: match.shopId, shopRole: match.role, shopIds, memberships };
  }
  return { shopId: first?.shopId, shopRole: first?.role, shopIds, memberships };
}

const shopHeader = (req: any) => req.headers['x-shop-id'] ?? req.query.shopId;

const AuthMiddleware = {
  verifyToken: (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    const decoded = decode(authHeader);
    if (!decoded) return res.status(401).json({ success: false, message: 'Invalid or expired token' });

    // A ban must apply at once, not when the token expires: check the account on every request.
    prisma.user
      .findUnique({ where: { userId: Number(decoded.userId) }, select: { ...userSelect, ...sessionCheck(decoded.sid) } })
      .then((user: any) => {
        if (!user) return res.status(401).json({ success: false, message: 'Account not found' });
        if (decoded.sid && !user.refreshTokens?.length) return res.status(401).json({ success: false, message: 'Session ended, please sign in again' });
        if (!user.isActive) return res.status(403).json({ success: false, message: 'Your account has been banned' });

        const ctx = resolveShopContext(user, shopHeader(req));
        if (ctx === 'forbidden') {
          return res.status(403).json({ success: false, message: 'Forbidden: Not a member of this shop' });
        }
        req.user = { userId: user.userId, role: user.role, sessionId: decoded.sid ?? null, ...ctx };
        next();
      })
      .catch(next);
  },

  // Public pages (shop, guest checkout): no token = guest, a valid token = signed in.
  // An expired token is a 401, not a guest, so the client refreshes instead of
  // showing guest prices or filing the order as a guest order.
  optionalToken: (req, res, next) => {
    if (!req.headers.authorization) return next();
    const decoded = decode(req.headers.authorization);
    if (!decoded) return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    prisma.user
      .findUnique({ where: { userId: Number(decoded.userId) }, select: { ...userSelect, ...sessionCheck(decoded.sid) } })
      .then((user: any) => {
        if (user && decoded.sid && !user.refreshTokens?.length) return res.status(401).json({ success: false, message: 'Session ended, please sign in again' });
        if (user?.isActive) {
          // On public pages a shop the visitor does not belong to is just a filter, not an error:
          // they shop there as a customer.
          let ctx = resolveShopContext(user, shopHeader(req));
          if (ctx === 'forbidden') ctx = resolveShopContext(user, undefined) as ShopContext;
          req.user = { userId: user.userId, role: user.role, ...ctx };
        }
        next();
      })
      .catch(next);
  },

  requireRole: (roles: string[]) => {
    return (req, res, next) => {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, message: 'Forbidden: Insufficient permissions' });
      }
      next();
    };
  },
};

export default AuthMiddleware;
