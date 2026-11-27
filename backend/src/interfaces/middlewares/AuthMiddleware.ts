import jwt from 'jsonwebtoken';
import prisma from '../../infrastructure/database/PrismaClient';

const decode = (header?: string) => {
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(header.slice(7), process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as any;
  } catch {
    return null;
  }
};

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
      .findUnique({
        where: { userId: Number(decoded.userId) },
        select: {
          isActive: true,
          role: true,
          shopMemberships: {
            where: { isActive: true, shop: { deletedAt: null, isActive: true } },
            select: { shopId: true, role: true },
            orderBy: { shopId: 'asc' },
          },
        },
      })
      .then((user) => {
        if (!user) return res.status(401).json({ success: false, message: 'Account not found' });
        if (!user.isActive) return res.status(403).json({ success: false, message: 'Your account has been banned' });

        const rawShop = req.headers['x-shop-id'] ?? req.query.shopId;
        const requestedStr = rawShop !== undefined ? String(rawShop).trim() : '';
        const requestedId = /^\d+$/.test(requestedStr) ? Number(requestedStr) : null;
        const shopIds = user.shopMemberships.map((m) => m.shopId);

        let shopId: number | undefined;
        let shopRole: string | undefined;

        if (user.role === 'admin') {
          if (requestedStr === 'all') {
            shopId = undefined;
            shopRole = 'owner';
          } else if (requestedId && requestedId > 0) {
            shopId = requestedId;
            shopRole = 'owner';
          } else {
            shopId = user.shopMemberships[0]?.shopId ?? 1;
            shopRole = user.shopMemberships[0]?.role ?? 'owner';
          }
        } else if (requestedId && requestedId > 0) {
          const match = user.shopMemberships.find((m) => m.shopId === requestedId);
          if (!match) {
            return res.status(403).json({ success: false, message: 'Forbidden: Not a member of this shop' });
          }
          shopId = match.shopId;
          shopRole = match.role;
        } else {
          shopId = user.shopMemberships[0]?.shopId;
          shopRole = user.shopMemberships[0]?.role;
        }

        req.user = { userId: Number(decoded.userId), role: user.role, shopId, shopRole, shopIds };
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
      .findUnique({
        where: { userId: Number(decoded.userId) },
        select: {
          userId: true,
          isActive: true,
          role: true,
          shopMemberships: {
            where: { isActive: true, shop: { deletedAt: null, isActive: true } },
            select: { shopId: true, role: true },
            orderBy: { shopId: 'asc' },
          },
        },
      })
      .then((user) => {
        if (user?.isActive) {
          const rawShop = req.headers['x-shop-id'] ?? req.query.shopId;
          const requestedStr = rawShop !== undefined ? String(rawShop).trim() : '';
          const requestedId = /^\d+$/.test(requestedStr) ? Number(requestedStr) : null;
          const shopIds = user.shopMemberships.map((m) => m.shopId);

          let shopId: number | undefined;
          let shopRole: string | undefined;

          if (user.role === 'admin') {
            if (requestedStr === 'all') {
              shopId = undefined;
              shopRole = 'owner';
            } else if (requestedId && requestedId > 0) {
              shopId = requestedId;
              shopRole = 'owner';
            } else {
              shopId = user.shopMemberships[0]?.shopId ?? 1;
              shopRole = user.shopMemberships[0]?.role ?? 'owner';
            }
          } else if (requestedId && requestedId > 0) {
            const match = user.shopMemberships.find((m) => m.shopId === requestedId);
            if (match) {
              shopId = match.shopId;
              shopRole = match.role;
            } else {
              shopId = user.shopMemberships[0]?.shopId;
              shopRole = user.shopMemberships[0]?.role;
            }
          } else {
            shopId = user.shopMemberships[0]?.shopId;
            shopRole = user.shopMemberships[0]?.role;
          }

          req.user = { userId: Number(decoded.userId), role: user.role, shopId, shopRole, shopIds };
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
