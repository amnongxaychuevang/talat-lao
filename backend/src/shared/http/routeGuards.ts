import rateLimit from 'express-rate-limit';
import AuthMiddleware from '../../interfaces/middlewares/AuthMiddleware';
import validate from '../../interfaces/middlewares/validate';
import uploadImage, { PRODUCT_PHOTO_MAX_MB, uploadOptionalImage } from '../../interfaces/middlewares/uploadImage';

export const { verifyToken, optionalToken, requireRole } = AuthMiddleware;

const SHOP_ADMIN_ROLES = new Set(['owner', 'manager']);
const SHOP_SALES_ROLES = new Set(['owner', 'manager', 'staff']);

const guard = (check: (user: any) => boolean) => (req: any, res: any, next: any) => {
  if (!req.user || !check(req.user)) {
    return res.status(403).json({ success: false, message: 'Forbidden: Insufficient permissions' });
  }
  next();
};

export const PLATFORM_ADMIN = requireRole(['admin']);
export const ADMIN = guard((u) => u.role === 'admin' || SHOP_ADMIN_ROLES.has(u.shopRole));
export const SALES = guard((u) => ['admin', 'employee'].includes(u.role) || SHOP_SALES_ROLES.has(u.shopRole));
export const CUSTOMER = requireRole(['customer']);
export const BACK_OFFICE = guard((u) => ['admin', 'employee', 'pack_team'].includes(u.role) || Boolean(u.shopRole));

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

export { validate, uploadImage, uploadOptionalImage, PRODUCT_PHOTO_MAX_MB };
