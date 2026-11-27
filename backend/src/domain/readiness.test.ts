import { describe, it, expect } from 'vitest';
import { envProblems, shopReadiness, type ShopFacts } from './readiness';

const ready: ShopFacts = {
  shopName: true, logo: true, contact: true, shopPhone: true, bankAccount: true, activeProducts: 3, activeCouriers: 2,
  publishedPages: ['returns', 'privacy'], emailEnabled: true, pushEnabled: true, googleEnabled: true, httpsUrl: true,
};

describe('shop readiness', () => {
  it('is all green when everything is set', () => {
    expect(shopReadiness(ready).every((c) => c.ok)).toBe(true);
  });
  it('lists missing required items first', () => {
    const checks = shopReadiness({ ...ready, bankAccount: false, logo: false });
    expect(checks[0]).toMatchObject({ key: 'bank', ok: false, level: 'required' });
    expect(checks[1]).toMatchObject({ key: 'logo', ok: false, level: 'recommended' });
  });
});

describe('production .env check', () => {
  const good = {
    PUBLIC_URL: 'https://talatlao.la', JWT_SECRET: 'x'.repeat(64), DB_PASSWORD: 'p'.repeat(24), DB_ROOT_PASSWORD: 'r'.repeat(24),
    ADMIN_PASSWORD: 'Strong-pass-2026', VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:a@b.la',
    SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'a@b.la', SMTP_PASS: 'app-pass', MAIL_FROM: 'a@b.la', GOOGLE_CLIENT_ID: 'id',
  };
  it('passes a complete setup', () => expect(envProblems(good)).toEqual([]));
  it('catches the dangerous mistakes as errors', () => {
    const keys = envProblems({ ...good, PUBLIC_URL: 'http://talatlao.la', JWT_SECRET: 'short', ADMIN_PASSWORD: 'admin', VAPID_PRIVATE_KEY: '' })
      .filter((p) => p.level === 'error').map((p) => p.key);
    expect(keys).toEqual(expect.arrayContaining(['PUBLIC_URL', 'JWT_SECRET', 'ADMIN_PASSWORD', 'VAPID_PUBLIC_KEY']));
  });
  it('only warns about optional features left off', () => {
    const problems = envProblems({ ...good, SMTP_HOST: '', MAIL_FROM: '', SMTP_USER: '', SMTP_PASS: '', GOOGLE_CLIENT_ID: '' });
    expect(problems.every((p) => p.level === 'warning')).toBe(true);
    expect(problems.map((p) => p.key)).toEqual(['SMTP_HOST', 'GOOGLE_CLIENT_ID']);
  });
});
