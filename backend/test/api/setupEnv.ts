import { testDatabaseUrl } from './testDb';

// Before any app code loads: point Prisma at the test database and switch off everything that
// would reach the outside world (e-mail, phone push, alerts).
process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = 'test';
for (const key of ['SMTP_HOST', 'MAIL_FROM', 'ALERT_EMAIL', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'GOOGLE_CLIENT_ID']) delete process.env[key];
process.env.JWT_SECRET ||= 'test-secret-at-least-32-characters-long!!';
// As behind nginx: tests that sign in many times send their own X-Forwarded-For (rate limits are per address).
process.env.TRUST_PROXY ||= '1';
