import rateLimit from 'express-rate-limit';
import AuthMiddleware from '../../interfaces/middlewares/AuthMiddleware';
import validate from '../../interfaces/middlewares/validate';
import uploadImage, { PRODUCT_PHOTO_MAX_MB, uploadImageFields, uploadOptionalImage } from '../../interfaces/middlewares/uploadImage';

export const { verifyToken, optionalToken, requireRole } = AuthMiddleware;

const SHOP_ADMIN_ROLES = new Set(['owner', 'manager']);
const SHOP_SALES_ROLES = new Set(['owner', 'manager', 'staff']);

const guard = (check: (user: any) => boolean) => (req: any, res: any, next: any) => {
  if (!req.user || !check(req.user)) {
    return res.status(403).json({ success: false, message: 'Forbidden: Insufficient permissions' });
  }
  next();
};

// Outside the platform admin, back-office rights come only from an active membership of the shop the
// request works in (shopId + shopRole from AuthMiddleware). The account-wide employee / pack_team role
// alone opens nothing: a removed member or a suspended shop must not fall back to "every shop".
const inShop = (u: any) => typeof u.shopId === 'number' && u.shopId > 0 && Boolean(u.shopRole);

export const PLATFORM_ADMIN = requireRole(['admin']);
export const ADMIN = guard((u) => u.role === 'admin' || (inShop(u) && SHOP_ADMIN_ROLES.has(u.shopRole)));
export const SALES = guard((u) => u.role === 'admin' || (inShop(u) && SHOP_SALES_ROLES.has(u.shopRole)));
export const CUSTOMER = requireRole(['customer']);
export const BACK_OFFICE = guard((u) => u.role === 'admin' || inShop(u));

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later' },
});

export const clientErrorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many reports' },
});

export const guestOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later' },
});

export { validate, uploadImage, uploadImageFields, uploadOptionalImage, PRODUCT_PHOTO_MAX_MB };
