import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import jwt from 'jsonwebtoken';

import expressRouter from './infrastructure/web/ExpressRouter';
import ErrorHandler from './interfaces/middlewares/ErrorHandler';
import shippingRepository from './infrastructure/repositories/ShippingRepository';
import { PUBLIC_DIR, PUBLIC_URL_PREFIX } from './infrastructure/storage/FileStorage';
import { startUnpaidOrderJob } from './infrastructure/jobs/cancelUnpaidOrders';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set in .env');
}

const app = express();

// Security headers (CSP, HSTS, X-Frame-Options, etc.)
app.use(helmet());

// CORS_ORIGIN accepts a comma-separated list; falls back to "allow all" only in dev.
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : process.env.NODE_ENV === 'production'
    ? []   // production with no CORS_ORIGIN configured = no cross-origin access, fail safe
    : true;
app.use(cors({ origin: corsOrigins }));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Behind a reverse proxy set TRUST_PROXY (e.g. "1") so req.ip is the client's address.
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);
}

// The signed-in user behind a request, if its token is valid (checked once per request).
const tokenUserId = (req: any): number | null => {
  if (req._rateLimitUser !== undefined) return req._rateLimitUser;
  const header = req.headers.authorization;
  let userId: number | null = null;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    try {
      userId = (jwt.verify(header.slice(7), process.env.JWT_SECRET as string) as { userId?: number }).userId ?? null;
    } catch { /* expired or invalid: treated as anonymous */ }
  }
  req._rateLimitUser = userId;
  return userId;
};

// Baseline limit for the whole API: per account when signed in, per IP otherwise.
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: (req) => (tokenUserId(req) ? 1500 : 600),
  keyGenerator: (req) => {
    const userId = tokenUserId(req);
    return userId ? `user:${userId}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please slow down and try again shortly' },
}));

// Product photos (random UUID names). Helmet's same-origin resource policy would stop the
// frontend (another port/domain) from showing them, so these files alone are cross-origin.
app.use(PUBLIC_URL_PREFIX, (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(PUBLIC_DIR, { index: false, fallthrough: false }));

app.get('/', (req, res) => {
  res.json({ success: true, message: 'Super E-commerce API is running' });
});

app.use('/api', expressRouter);

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use(ErrorHandler);

const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, async () => {
  await shippingRepository.ensureDefaults().catch((err) => console.error('Failed to seed shipping rates:', err));
  // Unpaid online bills give their stock back after the hours set in the shop settings.
  startUnpaidOrderJob();
  console.log(`Server is running on port ${PORT}`);
});
